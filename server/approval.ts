type Request = {
  existing: boolean;
  reference: string;
  review: string;
};

// Only the server knows the recipient. The applicant cannot supply an address
// or receive the approval link through the browser's status endpoint.
export async function sendApproval(
  key: string,
  admin: string,
  origin: string,
  email: string,
  request: Request,
) {
  const operation = request.existing ? "Connexion" : "Création de compte";
  const link = origin + "/#review=" + request.review;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: "Élan <onboarding@resend.dev>",
      to: [admin],
      subject: "Élan · " + operation + " · " + request.reference,
      text: [
        operation + " demandée pour " + email,
        "Référence " + request.reference,
        "Vérifiez l’adresse et la référence avec votre proche avant d’accepter.",
        "Ouvrez ce lien privé pour autoriser ou refuser cette demande dans les 15 minutes.",
        link,
        "Ne transférez pas ce message. Sans votre accord, aucun accès ne sera accordé.",
      ].join("\n\n"),
    }),
  });
  if (!response.ok) throw Error("Delivery failed");
}

export async function sendLoginNotice(key: string, admin: string, email: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: "Élan <onboarding@resend.dev>",
      to: [admin],
      subject: "Élan · Connexion · " + email,
      text: "Connexion à Élan avec le compte Google " + email + ". Ce compte a déjà été approuvé. Aucune action n’est nécessaire.",
    }),
  });
  if (!response.ok) throw Error("Login notice delivery failed");
}
