#pragma once
#include "studio.hpp"
const int skin = 0xd59167, cheek = 0xdc996e, lip = 0x9d503c, hair = 0xb6b8b2,
          brow = 0x574b43, jersey = 0x088378, trim = 0x075853, navy = 0x233653,
          shoe = 0x294562, sole = 0xfaf8ef, orange = 0xff9947, metal = 0xa9b8ba,
          wood = 0xbe8250;
V axis(double deg) { return {sin(rad(deg)), cos(rad(deg)), 0}; }
V ahead(double deg) { return axis(deg + 90); }
V down(double deg) { return axis(180 - deg); }
V midpoint(V a, V b, V towards, double l, double m) {
  // Two-bone inverse kinematics with a pole vector to choose the bend
  // direction.
  V dir = (b - a).unit();
  double d = clamp((b - a).length(), abs(l - m) + .01, l + m);
  double along = (l * l - m * m + d * d) / (2 * d);
  return a + dir * along +
         (towards - dir * towards.dot(dir)).unit() *
             sqrt(max(0., l * l - along * along));
}
void head(V neck, double angle) {
  V up = axis(angle), f = ahead(angle);
  V o = neck + up * 17 + f * 2;
  auto local = [&](double x, double y, double z = 0.) {
    return o + f * x + up * y + Z * z;
  };
  auto oval = [&](V at, double x, double y, double z, int c) {
    ell(at, f * x, up * y, Z * z, c);
  };
  rod(neck - up * 2, local(-1, -6), 5.65, skin, 5.1);
  lathe(o, f, up, Z, cheek,
        {{-11.9, 0, 0, 5},
         {-11.4, 3.8, 4, 4.6},
         {-9, 6.65, 5.7, 1.9},
         {-5, 8.35, 7, .65},
         {-1, 9, 7.65},
         {2, 9.3, 7.9},
         {5, 8.75, 7.55},
         {9, 6, 6},
         {11, 0, 0}},
        32);
  // Tapered silver hair, temples and sideburns.
  lathe(o, f, up, Z, hair,
        {{-6.5, .5, .5, -6.8},
         {-4.5, 3.8, 5.5, -5.7},
         {1.6, 7.6, 8.2, -2.5},
         {4.25, 8.85, 8.35, -1.2},
         {6.5, 9.7, 7.87, -.65},
         {9.6, 7.8, 6.8, -.4},
         {11.55, 5.2, 5.2},
         {12.25, 0, 0}},
        32);
  oval(local(3, 8.1, -.8), 6.2, 4.43, 6.4, hair);
  for (int s : {-1, 1}) {
    oval(local(0, -2, s * 7.52), 1.85, 2.77, .98, skin);
    oval(local(.35, -2, s * 8.15), 1, 1.6, .47, 0xb67554);
    oval(local(2, 2, s * 7.44), 1.1, 3.2, .65, hair);
    oval(local(7.84, -1.5, s * 3.23), .7, .76, 1.15, 0x382e2b);
    oval(local(8.42, -1.3, s * 3.25), .16, .19, .19, sole);
    rod(local(8.77, .05, s * 1.88), local(7.95, .49, s * 3.8), .49, brow, .47);
    rod(local(7.95, .49, s * 3.8), local(7.02, .16, s * 5.15), .47, brow, .21);
    rod(local(8.8, -7), local(8.18, -6.6, s * 2.7), .24, lip, .14);
  }
  oval(local(8.6, -2.55), 1.22, 2.9, 1.12, skin);
  oval(local(9.4, -4.05), 1.4, 1.25, 1.45, cheek);
}
void body(V hip, double angle, double roll, bool bridge) {
  V up = axis(angle), f = ahead(angle);
  V neck = hip + up * 54;
  ell(hip + up * 1.5, f * 11.2, up * 12, Z * 16.8, navy);
  lathe(hip, f, up, Z, jersey,
        {{1, 0, 0},
         {1.1, 11.55, 16.9},
         {2.5, 11.7, 17.1},
         {6, 11.1, 16.7},
         {9, 11.5, 16.8},
         {12, 10.96, 16.3},
         {16, 11.12, 16},
         {22, 11.3, 16.3},
         {29, 11.37, 17.1},
         {38, 12.25, 18.75, .4},
         {43, 12.52, 20, .7},
         {47, 11.94, 21.5, .35},
         {50 + roll * .65, 10.1, 21.8},
         {54 + roll * .6, 7.5, 17},
         {56.6, 6.3, 6.7},
         {57, 0, 0}},
        36);
  rod(neck + up * 2, neck + up * 3.5, 6.7, trim, 6.35, 28);
  V logo = hip + up * 44 + f * 11.9 - Z * 8.8;
  ell(logo, f * .7, up * 1.65, Z * .7, sole);
  ell(logo + Z * 2 + up * .9, f * 1, up * 2.6, Z * .7, sole);
  head(neck, bridge ? -90 : angle);
}
void segment(V a, V b, int color, const vector<Ring>& sections) {
  V v = (b - a).unit(), u = (abs(v.z) > .94 ? Y : Z).cross(v).unit(),
    w = v.cross(u);
  vector<Ring> scaled = sections;
  for (auto& k : scaled) k.y *= (b - a).length();
  lathe(a, u, v, w, color, scaled);
}
void leg(V hip, V knee, V ankle) {
  segment(hip, knee, navy,
          {{-.21, .3, .3},
           {-.15, 7.4, 6.8},
           {0, 10.5, 8.85},
           {.21, 10.3, 8.4},
           {.5, 8.9, 7.3},
           {.8, 6.9, 6.1},
           {.95, 6.3, 5.85},
           {1.04, 5.8, 5.25},
           {1.12, 2, 2},
           {1.13, 0, 0}});
  segment(knee, ankle, navy,
          {{-.12, 0, 0},
           {-.06, 5.25, 4.9},
           {.03, 6, 5.6},
           {.24, 6.4, 5.8, -.6},
           {.35, 6.5, 5.85, -.7},
           {.6, 5, 4.65},
           {.82, 4.2, 4.05},
           {.86, 4.6, 4.35},
           {.91, 4.2, 3.95},
           {.92, 0, 0}});
  rod(mix(knee, ankle, .88), ankle, 3.82, sole, 3.65);
}
void sneaker(V ankle, double angle) {
  V f = ahead(angle), up = axis(angle);
  auto pt = [&](double x, double y, double z = 0.) {
    return ankle + f * x + up * y + Z * z;
  };
  lathe(ankle, f, up, Z, sole,
        {{-8.98, 0, 0, 5},
         {-8.95, 10.8, 4.8, 4.7},
         {-8.35, 13.2, 5.43, 6},
         {-6.9, 13.4, 5.55, 6},
         {-5.8, 13.3, 5.4, 6},
         {-5.75, 0, 0}},
        30);
  lathe(ankle, f, up, Z, shoe,
        {{-6.32, 0, 0, 5},
         {-6.3, 13.14, 5.22, 6},
         {-4.3, 13, 5.28, 5.9},
         {-2.7, 11.8, 5.05, 5},
         {-.5, 8.4, 4.65, 1.8},
         {2.2, 6.4, 4.17, .2},
         {3.1, 5.65, 3.97, .2},
         {3.2, 0, 0}},
        26);
  for (int s : {-1, 1}) {
    rod(pt(.1, -4, s * 4.85), pt(4, -1, s * 4.75), .68, 0x53c6b3);
    rod(pt(3, -4.5, s * 5.18), pt(6, -2, s * 4.76), .6, 0x53c6b3);
  }
  for (int i = 0; i < 3; i++)
    rod(pt(6 + i * 1.85, 1.8 - i * 1.29, -2.8),
        pt(6 + i * 1.85, 1.8 - i * 1.29, 2.8), .42, sole);
  if (abs(angle) < .1) ground(ankle + X * 6, 16, 6.7, .34);
}
void arm(V shoulder, V elbow, V wrist, int side) {
  segment(shoulder, elbow, skin,
          {{0, 4.5, 4.5},
           {.22, 6.4, 6.4},
           {.52, 6.08, 5.96},
           {.85, 4.68, 4.56},
           {1, 4.26, 4.24},
           {1.12, 1, 1},
           {1.13, 0, 0}});
  segment(shoulder, elbow, jersey,
          {{-.234, 0, 0},
           {-.22, 3.7, 3.7},
           {-.13, 6.6, 6.6},
           {0, 7.77, 7.77},
           {.16, 7.9, 7.9},
           {.41, 7.35, 7.35},
           {.51, 7.15, 7.15},
           {.515, 0, 0}});
  rod(mix(shoulder, elbow, .477), mix(shoulder, elbow, .52), 7.3, trim, 7.19,
      24);
  ball(elbow, 4.25, skin);
  segment(elbow, wrist, cheek,
          {{-.05, 1, 1},
           {0, 4.12, 4.1},
           {.16, 4.95, 4.75},
           {.32, 4.7, 4.56},
           {.65, 3.39, 3.45},
           {.96, 2.75, 2.84},
           {1.01, 2.6, 2.7},
           {1.05, 0, 0}});
  if (side == 1) {
    V t = mix(elbow, wrist, .85);
    rod(mix(elbow, wrist, .8), mix(elbow, wrist, .91), 3.7, orange, 3.58);
    ball(t + Z * 2.93, 1.93, navy);
  }
}
void hand(V center, V dir, V width, bool grip, bool weight) {
  dir = dir.unit();
  width = (width - dir * width.dot(dir)).unit();
  V palm = dir.cross(width);
  ell(center, width * 4.1, dir * (grip ? 5.4 : 5), palm * (grip ? 3.9 : 2.55),
      cheek);
  for (int i = 0; i < 4; i++) {
    V p = center + width * ((i - 1.5) * 1.77) + dir * (grip ? 1.95 : 5.7);
    ell(p, width * 1.03, dir * (grip ? 3.1 : 4.7 - .58 * abs(i - 1)),
        palm * (grip ? 3.04 : 1.32), skin, 12);
  }
  ell(center + width * 3.6 - palm * 1.3, dir * 3.6, palm * 1.76, width * 1.45,
      skin, 12);
  if (weight) {
    rod(center - width * 8, center + width * 8, 1.75, metal);
    for (int s : {-1, 1}) {
      V v = width * s;
      rod(center + v * 5.9, center + v * 6.4, 6.1, navy, 6.8, 10);
      rod(center + v * 6.4, center + v * 11.1, 6.8, navy, 6.8, 10);
      rod(center + v * 11.1, center + v * 11.6, 6.8, navy, 6.1, 10);
      rod(center + v * 11.65, center + v * 11.78, 3.55, orange);
    }
  }
}
void chair(double x, double z, bool back) {
  double rear = x + (back ? -21 : 21);
  for (int s : {-1, 1}) {
    double l = z + 20 * s;
    for (int side : {-1, 1}) {
      V foot{x + side * 21, 0, l};
      rod(foot, foot + Y * ((foot.x == rear) ? 90 : 41), 2.1, wood);
      ground(foot, 6, 6, .22);
    }
  }
  box({x, 39, z}, {48, 4, 46}, wood);
  box({rear, 83, z}, {4.5, 14, 44}, wood);
  box({rear, 68, z}, {3, 6, 42}, wood);
  ground({x, 0, z}, 32, 31, .1);
}
