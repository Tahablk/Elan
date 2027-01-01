import pg from "pg";
import { MONTHLY_AI_LIMIT, usageCost } from "./budget.js";
import { mkdir } from "node:fs/promises";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import {
  initial,
  sharedWorkout,
  type FamilyState,
  type Data,
} from "../src/data.js";
export type Account = {
  id: string;
  google: string | null;
  revision: number;
  data: Data;
};
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
type Query = (sql: string, params?: unknown[]) => Promise<any[]>;
export async function connect(url?: string, dir = ".data/db") {
  if (!url && dir !== "memory://") await mkdir(dir, { recursive: true });
  const local = url
    ? null
    : new (await import("@electric-sql/pglite")).PGlite(dir);
  const pool = url
    ? new pg.Pool({
        connectionString: url,
        max: 3,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 10000,
        allowExitOnIdle: true,
      })
    : null;
  async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
    if (local)
      return local.transaction(async (tx) =>
        fn(async (s, p) => (await tx.query(s, p)).rows),
      );
    const client = await pool!.connect();
    try {
      await client.query("BEGIN");
      const value = await fn(async (s, p) => (await client.query(s, p)).rows);
      await client.query("COMMIT");
      return value;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  await transaction(async (q) => {
    // Cold starts can overlap. Only one invocation should bootstrap a fresh store.
    if (pool) await q("SELECT pg_advisory_xact_lock(402701)");
    await q(
      "CREATE TABLE IF NOT EXISTS ai_usage (bucket text PRIMARY KEY, used integer NOT NULL)",
    );
    await q(
      "CREATE TABLE IF NOT EXISTS accounts (id uuid PRIMARY KEY, google text UNIQUE, revision integer NOT NULL DEFAULT 0, data jsonb NOT NULL)",
    );
    await q(`CREATE TABLE IF NOT EXISTS login_requests (
      browser text PRIMARY KEY, review text UNIQUE NOT NULL, reference text NOT NULL,
      google text NOT NULL, email text NOT NULL, admin text NOT NULL, previous uuid,
      existing boolean NOT NULL, expires timestamptz NOT NULL, decision boolean,
      used boolean NOT NULL DEFAULT false)`);
    await q(`DO $$ BEGIN
      IF EXISTS(SELECT FROM pg_class WHERE oid='login_requests'::regclass AND NOT relrowsecurity) THEN
        ALTER TABLE login_requests ENABLE ROW LEVEL SECURITY;
      END IF;
    END $$`);
    await q(`CREATE TABLE IF NOT EXISTS family_codes (
      hash text PRIMARY KEY, viewer uuid UNIQUE NOT NULL REFERENCES accounts ON DELETE CASCADE,
      label text NOT NULL, expires timestamptz NOT NULL)`);
    await q(`CREATE TABLE IF NOT EXISTS family_links (
      id uuid PRIMARY KEY, trainer uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
      viewer uuid NOT NULL REFERENCES accounts ON DELETE CASCADE, trainer_name text NOT NULL,
      viewer_name text NOT NULL, UNIQUE(trainer,viewer), CHECK(trainer<>viewer))`);
    await q(
      "CREATE INDEX IF NOT EXISTS family_by_viewer ON family_links(viewer)",
    );
    // Only the table owner (the backend connection) can resolve invitations and links.
    await q(`DO $$ BEGIN
      IF EXISTS(SELECT FROM pg_class WHERE oid='family_links'::regclass AND NOT relrowsecurity) THEN
        ALTER TABLE family_links ENABLE ROW LEVEL SECURITY;
        ALTER TABLE family_codes ENABLE ROW LEVEL SECURITY;
      END IF;
    END $$`);
    await q(`DO $$ BEGIN
      IF NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid='family_codes'::regclass AND attname='friend' AND NOT attisdropped) THEN
        ALTER TABLE family_codes ADD COLUMN friend boolean NOT NULL DEFAULT false;
      END IF;
      IF NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid='family_links'::regclass AND attname='pair' AND NOT attisdropped) THEN
        ALTER TABLE family_links ADD COLUMN pair uuid;
      END IF;
    END $$`);
    await q(`CREATE TABLE IF NOT EXISTS monitor_accounts(
      inbox text PRIMARY KEY, owner uuid NOT NULL REFERENCES accounts ON DELETE CASCADE)`);
    await q(`DO $$ BEGIN
      IF EXISTS(SELECT FROM pg_class WHERE oid='monitor_accounts'::regclass AND NOT relrowsecurity) THEN
        ALTER TABLE monitor_accounts ENABLE ROW LEVEL SECURITY;
      END IF;
    END $$`);
    if (pool) {
      if (
        (
          await q(
            "SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='accounts' AND policyname='private_account'",
          )
        ).length
      )
        return;
    }
    await q(
      "CREATE TABLE IF NOT EXISTS sessions (hash text PRIMARY KEY, owner uuid NOT NULL REFERENCES accounts ON DELETE CASCADE, expires timestamptz NOT NULL)",
    );
    await q(
      "DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='elan_reader') THEN CREATE ROLE elan_reader NOLOGIN; END IF; END $$",
    );
    await q("GRANT elan_reader TO CURRENT_USER");
    await q("GRANT USAGE ON SCHEMA public TO elan_reader");
    await q(
      "GRANT SELECT, DELETE, UPDATE(data,revision) ON accounts TO elan_reader",
    );
    await q("ALTER TABLE accounts ENABLE ROW LEVEL SECURITY");
    await q("DROP POLICY IF EXISTS private_account ON accounts");
    await q(
      "CREATE POLICY private_account ON accounts TO elan_reader USING (id::text = current_setting('elan.owner',true))",
    );
    await q("CREATE INDEX IF NOT EXISTS sessions_by_owner ON sessions(owner)");
    await q("DELETE FROM sessions WHERE expires < now()");
    await q(
      "DELETE FROM accounts WHERE google IS NULL AND NOT EXISTS (SELECT FROM sessions WHERE owner=accounts.id)",
    );
  });
  async function scoped<T>(owner: string, fn: (q: Query) => Promise<T>) {
    return transaction(async (q) => {
      await q("SELECT set_config('elan.owner',$1,true)", [owner]);
      await q("SET LOCAL ROLE elan_reader");
      return fn(q);
    });
  }
  async function startSession(
    q: Query,
    day: number,
    google?: string,
    previous?: string,
  ) {
    const token = randomBytes(32).toString("hex");
    let owner = google
      ? (await q("SELECT id FROM accounts WHERE google=$1", [google]))[0]?.id
      : null;
    if (!owner && previous && google) {
      owner = (
        await q(
          "UPDATE accounts SET google=$1 WHERE id=$2 AND google IS NULL RETURNING id",
          [google, previous],
        )
      )[0]?.id;
      if (owner) await q("DELETE FROM sessions WHERE owner=$1", [owner]);
    }
    if (!owner) {
      owner = randomUUID();
      await q("INSERT INTO accounts(id,google,data) VALUES ($1,$2,$3)", [
        owner,
        google ?? null,
        JSON.stringify(initial(day)),
      ]);
    }
    await q("INSERT INTO sessions VALUES($1,$2,now()+interval '90 days')", [
      digest(token),
      owner,
    ]);
    return token;
  }
  return {
    async issueCode(viewer: string, label: string, friend = false) {
      const code = randomBytes(6).toString("hex").toUpperCase();
      await transaction((q) =>
        q(
          `INSERT INTO family_codes(hash, viewer, label, friend, expires)
        VALUES ($1,$2,$3,$4,now()+interval '15 minutes')
        ON CONFLICT(viewer) DO UPDATE SET hash=excluded.hash,label=excluded.label,expires=excluded.expires,friend=excluded.friend`,
          [digest(code), viewer, label, friend],
        ),
      );
      return { code };
    },
    previewCode(trainer: string, code: string) {
      return transaction(
        async (q) =>
          (
            await q(
              "SELECT label,friend FROM family_codes WHERE hash=$1 AND expires>now() AND viewer<>$2",
              [digest(code), trainer],
            )
          )[0],
      );
    },
    share(trainer: string, code: string, label: string, friend = false) {
      return transaction(async (q) => {
        const invitation = (
          await q(
            "DELETE FROM family_codes WHERE hash=$1 AND expires>now() AND viewer<>$2 AND friend=$3 RETURNING viewer,label",
            [digest(code), trainer, friend],
          )
        )[0];
        if (!invitation) return false;
        const pair = friend ? randomUUID() : null;
        async function link(
          from: string,
          to: string,
          trainerName: string,
          viewerName: string,
        ) {
          await q(
            `INSERT INTO family_links(id,trainer,viewer,trainer_name,viewer_name,pair) VALUES($1,$2,$3,$4,$5,$6)
          ON CONFLICT(trainer,viewer) DO UPDATE SET trainer_name=excluded.trainer_name,viewer_name=excluded.viewer_name,pair=coalesce(excluded.pair,family_links.pair)`,
            [randomUUID(), from, to, trainerName, viewerName, pair],
          );
        }
        await link(trainer, invitation.viewer, label, invitation.label);
        if (friend)
          await link(invitation.viewer, trainer, invitation.label, label);
        return true;
      });
    },
    revoke(owner: string, link: string) {
      return transaction((q) =>
        q(
          `DELETE FROM family_links WHERE (trainer=$2 OR viewer=$2) AND (id=$1 OR pair IN (SELECT pair FROM family_links WHERE id=$1 AND (trainer=$2 OR viewer=$2)))`,
          [link, owner],
        ),
      );
    },
    async shareMonitor(owner: string, admin: string, label: string) {
      if (!admin) return false;
      return transaction(
        async (q) =>
          (
            await q(
              `INSERT INTO family_links(id,trainer,viewer,trainer_name,viewer_name)
      SELECT $1,$2,m.owner,$3,'Coach' FROM monitor_accounts m WHERE inbox=$4 AND m.owner<>$2
      ON CONFLICT(trainer,viewer) DO UPDATE SET trainer_name=excluded.trainer_name RETURNING id`,
              [randomUUID(), owner, label, digest(admin)],
            )
          ).length === 1,
      );
    },
    family(owner: string, admin = ""): Promise<FamilyState> {
      // Only a link approved by the trainer allows a cross-account read.
      return transaction(async (q) => {
        const sharing = await q(
          "SELECT id,viewer_name AS name FROM family_links WHERE trainer=$1 ORDER BY viewer_name,id",
          [owner],
        );
        const rows = await q(
          `SELECT l.id,l.pair,l.trainer_name AS name,a.data->'workouts' AS workouts
          FROM family_links l JOIN accounts a ON a.id=l.trainer WHERE l.viewer=$1 ORDER BY l.trainer_name,l.id`,
          [owner],
        );
        const following = rows.map(({ id, name, workouts, pair }) => ({
          ...(pair ? { friend: true } : {}),
          id,
          name,
          workouts: sharedWorkout
            .array()
            .parse(workouts)
            .map((w) => ({
              ...w,
              sets: w.sets.filter((s) => s.reps || s.seconds),
            }))
            .filter((w) => w.sets.length)
            .reverse()
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 30),
        }));
        const result: FamilyState = { sharing, following };
        if (admin) {
          const [coach] = await q(
            "SELECT owner FROM monitor_accounts WHERE inbox=$1",
            [digest(admin)],
          );
          if (coach?.owner === owner) {
            result.roster = await q(
              `SELECT coalesce(nullif(left(a.data->'profile'->>'name',40),''),left(a.id::text,6)) AS name,
            l.id AS link FROM accounts a LEFT JOIN family_links l ON l.trainer=a.id AND l.viewer=$1
            WHERE a.google IS NOT NULL AND a.id<>$1 ORDER BY name,a.id`,
              [owner],
            );
          } else if (coach) {
            const [existing] = await q(
              "SELECT id FROM family_links WHERE trainer=$1 AND viewer=$2",
              [owner, coach.owner],
            );
            result.monitor = existing?.id || "available";
          }
        }
        return result;
      });
    },
    async reserveAI(amount: number, now = new Date()) {
      if (
        !Number.isSafeInteger(amount) ||
        amount <= 0 ||
        amount > MONTHLY_AI_LIMIT
      )
        throw Error("Invalid reservation");
      const bucket = "ai-usd:" + now.toISOString().slice(0, 7);
      const reserved = await transaction(
        async (q) =>
          (
            await q(
              "INSERT INTO ai_usage(bucket,used) VALUES ($1,$2) ON CONFLICT(bucket) DO UPDATE SET used=ai_usage.used+$2 WHERE ai_usage.used+$2<=$3 RETURNING used",
              [bucket, amount, MONTHLY_AI_LIMIT],
            )
          ).length > 0,
      );
      if (!reserved) return;
      let settled = false;
      return async (usage: unknown) => {
        if (settled) return;
        const cost = usageCost(usage);
        if (cost === undefined) return;
        settled = true;
        // Missing usage retains the full reservation. Never refund above reserve.
        const adjustment = Math.max(0, cost) - amount;
        await transaction((q) =>
          q("UPDATE ai_usage SET used=GREATEST(0,used+$2) WHERE bucket=$1", [
            bucket,
            adjustment,
          ]),
        );
      };
    },
    async reserveChat(owner: string, now = new Date()) {
      try {
        return await transaction(async (q) => {
          const period = now.toISOString();
          for (const [bucket, limit] of [
            ["month:" + period.slice(0, 7), 1000],
            ["day:" + owner + ":" + period.slice(0, 10), 20],
          ] as const) {
            const rows = await q(
              "INSERT INTO ai_usage(bucket,used) VALUES ($1,1) ON CONFLICT(bucket) DO UPDATE SET used=ai_usage.used+1 WHERE ai_usage.used<$2 RETURNING used",
              [bucket, limit],
            );
            if (!rows.length) throw Error("CHAT_QUOTA");
          }
          return true;
        });
      } catch (e) {
        if (e instanceof Error && e.message === "CHAT_QUOTA") return false;
        throw e;
      }
    },
    open(day: number, google?: string, previous?: string) {
      return transaction((q) => startSession(q, day, google, previous));
    },
    approvedGoogle(google: string) {
      return transaction(async (q) =>
        (await q("SELECT 1 FROM accounts WHERE google=$1", [google])).length > 0,
      );
    },
    async requestLogin(
      google: string,
      email: string,
      admin: string,
      previous?: string,
    ) {
      const browser = randomBytes(32).toString("hex");
      const review = randomBytes(32).toString("hex");
      const reference = randomBytes(3).toString("hex").toUpperCase();
      return transaction(async (q) => {
        // Persist limits across concurrent function invocations.
        await q("SELECT pg_advisory_xact_lock(402702)");
        await q("DELETE FROM login_requests WHERE expires <= now()");
        const [limit] = await q(
          `SELECT count(*) AS total,
          count(*) FILTER(WHERE google=$1) AS personal
          FROM login_requests`,
          [google],
        );
        if (+limit.total >= 24 || +limit.personal >= 4) return;
        const existing =
          (await q("SELECT 1 FROM accounts WHERE google=$1", [google])).length >
          0;
        await q(
          `INSERT INTO login_requests(browser,review,reference,google,email,admin,previous,existing,expires)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '15 minutes')`,
          [
            digest(browser),
            digest(review),
            reference,
            google,
            email,
            admin,
            previous ?? null,
            existing,
          ],
        );
        return { browser, review, reference, existing };
      });
    },
    reviewLogin(review: string, admin: string, answer?: boolean) {
      return transaction(async (q) => {
        const where =
          " WHERE review=$1 AND admin=$2 AND expires>now() AND decision IS NULL AND NOT used";
        const [row] =
          answer === undefined
            ? await q(
                "SELECT email,reference,existing FROM login_requests" + where,
                [digest(review), admin],
              )
            : await q(
                "UPDATE login_requests SET decision=$3" +
                  where +
                  " RETURNING reference",
                [digest(review), admin, answer],
              );
        return row;
      });
    },
    async checkLogin(browser: string, admin: string, day: number) {
      return transaction(async (q) => {
        const key = digest(browser);
        const [row] = await q(
          "SELECT * FROM login_requests WHERE browser=$1 AND admin=$2 AND expires>now() AND NOT used FOR UPDATE",
          [key, admin],
        );
        if (!row) return { status: "expired" };
        if (row.decision === null)
          return { status: "pending", reference: row.reference };
        await q(
          "UPDATE login_requests SET used=true, email='' WHERE browser=$1",
          [key],
        );
        if (!row.decision) return { status: "denied" };
        // A request to log in cannot recreate an erased account, or vice versa.
        const existing =
          (await q("SELECT 1 FROM accounts WHERE google=$1", [row.google]))
            .length > 0;
        if (existing !== row.existing) return { status: "expired" };
        const token = await startSession(q, day, row.google, row.previous);
        // The verified OAuth address is captured before redacting the approval request.
        // Neither the editable first name nor a client-supplied role grants access.
        if (admin && row.email.toLowerCase() === admin.toLowerCase()) {
          await q(
            `INSERT INTO monitor_accounts(inbox,owner) SELECT $1,id FROM accounts WHERE google=$2
          ON CONFLICT(inbox) DO UPDATE SET owner=excluded.owner`,
            [digest(admin), row.google],
          );
        }
        return { status: "approved", token };
      });
    },
    async owner(token: string): Promise<string | undefined> {
      if (!token) return;
      return transaction(
        async (q) =>
          (
            await q(
              "SELECT owner FROM sessions WHERE hash=$1 AND expires>now()",
              [digest(token)],
            )
          )[0]?.owner,
      );
    },
    read(owner: string): Promise<Account | undefined> {
      return scoped(
        owner,
        async (q) =>
          (await q("SELECT * FROM accounts WHERE id=$1", [owner]))[0],
      );
    },
    save(owner: string, revision: number, data: Data) {
      return scoped(
        owner,
        async (q) =>
          (
            await q(
              "UPDATE accounts SET data=data || $1::jsonb,revision=revision+1 WHERE id=$2 AND revision=$3 RETURNING revision",
              [JSON.stringify(data), owner, revision],
            )
          )[0]?.revision as number | undefined,
      );
    },
    logout(token: string) {
      return transaction((q) =>
        q("DELETE FROM sessions WHERE hash=$1", [digest(token)]),
      );
    },
    erase(owner: string) {
      return scoped(owner, (q) =>
        q("DELETE FROM accounts WHERE id=$1", [owner]),
      );
    },
    close: () => (local ? local.close() : pool!.end()),
  };
}
