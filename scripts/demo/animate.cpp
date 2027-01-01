#include "coach.hpp"
using namespace std;
// Steering angles are absolute from vertical. Contact points stay fixed during
// a rep.
vector<unsigned char> pose(string id, double t, int size, bool seated,
                           bool weighted) {
  faces.clear();
  floorShadows.clear();
  bool push = id == "pushup", bridge = id == "bridge", row = id == "row",
       kick = id == "triceps", wall = id == "wall", stand = id == "chair",
       squat = id == "squat", ham = id == "hamstring", hang = id == "hang",
       roll = id == "roll", march = id == "warm", press = id == "press",
       raise = id == "raise", band = id == "band", curl = id == "curl" || band;
  bool sitting = seated || id == "leg" || id == "ankle";
  double yaw = 20, pitch = 7, span = 203;
  V center = {2, 89, 0};
  double bend = 0, shin = 0, thigh = 0;
  if (squat) {
    shin = 24 * t;
    thigh = 68 * t;
    bend = 36 * t;
    center.x = -5;
    yaw = 30;
  }
  if (stand || sitting) {
    double sit = sitting ? 1 : 1 - pow(t, 1.3);
    shin = 7 * sit + (stand ? 10 * sin(pi * t) : 0);
    thigh = 90 * sit;
    bend = stand ? 35 * pow(sin(pi * pow(t, .67)), 1.6) + 5 * sit : 1;
    chair(-45, 0, true);
    center.x = -18;
    if (sitting) {
      center.y = 70;
      span = 159;
    }
    if (id == "leg") {
      center.x = -3;
      yaw = 24;
      span = 171;
    }
    if (id == "ankle") {
      yaw = 31;
      pitch = 12;
    }
  }
  if (id == "hinge" || row || kick) {
    double hinge = id == "hinge" ? t : 1;
    shin = 6 * hinge;
    thigh = 34 * hinge;
    bend = (id == "hinge" ? 58 : 61) * hinge;
    if (row || kick) {
      chair(94, -13, true);
      center = {17, 70, 0};
      span = 221;
      yaw = 14;
      pitch = 9;
    }
  }
  if (ham) {
    chair(52, 0, true);
    yaw = 21;
    center.x = 5;
  }
  if (id == "knee" || march) {
    yaw = march ? 58 : 22;
    chair(8, -55, true);
    center.x = 4;
  }
  if (band || id == "curl") {
    yaw = band ? 57 : 37;
  }
  if (raise || press || hang) {
    yaw = 82;
    pitch = 5;
  }
  if (roll) {
    yaw = 34;
    pitch = 6;
    span = 119;
  }
  if (press || hang) {
    center.y += 17;
    span += 36;
  }
  if (wall) {
    bend = 5.2 + 10.7 * t;
    shin = bend;
    thigh = -bend;
    center.x = 31;
    yaw = -15;
    box({78, 96, 0}, {6, 192, 87}, 0xb5cdc6);
    ground({76, 0, 0}, 12, 61, .19);
  }
  V ankle = {0, 9, 0};
  V knee = ankle + axis(shin) * 42;
  V hip = knee + axis(-thigh) * 44;
  if (hang) {
    hip.y -= 2.7 * max(0., (t - .68) / .32);
    knee = midpoint(ankle, hip, X, 42, 44);
    rod({0, 209, -66}, {0, 209, 66}, 2.1, shoe);
    for (int s : {-1, 1}) rod({0, 0, s * 65.}, {0, 209, s * 65.}, 2.8, metal);
  }
  if (push) {
    ankle = {-82, 18, 0};
    bend = acos((64. - 43 * t - ankle.y) / 140.) * 180 / pi;
    knee = ankle + axis(bend) * 42;
    hip = knee + axis(bend) * 44;
    center = {0, 41, 0};
    span = 211;
    yaw = 10;
    pitch = 9;
  }
  if (bridge) {
    V upper = {-48, 12.5, 0};
    bend = -90 - 27 * t;
    hip = upper - axis(bend) * 54;
    ankle = {58, 9, 0};
    knee = midpoint(hip, ankle, Y, 44, 42);
    center = {3, 29, 0};
    span = 193;
    yaw = 9;
    pitch = 9;
    ground(upper - X * 10, 36, 26, .17);
  }
  if (push || bridge) {
    box({0, .1, 0}, {202, .35, 74}, 0x9bc7bf);
    ground({}, 103, 41, .12);
  }
  double swing = roll ? sin(2 * pi * t) : 0,
         lift = roll ? 6 * sq(sin(pi * t)) : 0;
  if (roll) {
    center = hip + V{6, 39, 0};
  }
  if (id == "ankle") {
    center = {-10, 32, 0};
    span = 108;
  }
  ground(hip, 47, 37, .11);
  body(hip, bend, lift, bridge);
  for (int s : {-1, 1}) {
    V thighRoot = hip + Z * (s * 9.2), k = knee + Z * (s * 11.3),
      foot = ankle + Z * (s * 13.);
    double shoeAngle = 0;
    if (ham && s > 0) {
      foot = k + down(-83 * t) * 42 + Z * 1.7;
      shoeAngle = -70 * t;
    }
    if (id == "leg" && s > 0) foot = k + down(-7 + 88 * t) * 42 + Z * 1.7;
    if (id == "leg" && s > 0) shoeAngle = -54 * t;
    if (id == "ankle") {
      shoeAngle = -25 * t;
      V heel = foot - X * 5 - Y * 9;
      foot = heel + ahead(shoeAngle) * 5 + axis(shoeAngle) * 9;
      ground(heel, 10, 7, .29);
    }
    double step = march                   ? max(0., sin(2 * pi * t) * s)
                  : s > 0 && id == "knee" ? t
                                          : 0;
    if (step > 0) {
      k = thighRoot + down((march ? 45 : 76) * step) * 44 + Z * (s * 2.1);
      foot = k + down(-8 * step) * 42 + Z * (1.7 * s);
      shoeAngle = 9 * step;
    }
    if (push) shoeAngle = 65;
    leg(thighRoot, k, foot);
    sneaker(foot, shoeAngle);
    V shoulder =
        hip + axis(bend) * 54 + Z * (s * 19.) + X * (4 * swing) + Y * lift;
    V elbow = shoulder + down(5) * 30.6 + Z * (s * 4.);
    V wrist = elbow + down(9) * 26.8 + Z * (s * 2.1);
    V width = Z * s;
    bool grip = weighted || curl || press || raise || kick || row;
    if (curl) {
      elbow = shoulder + down(2 + t * 5) * 30.6 + Z * (s * 5.);
      wrist = elbow + down(5 + 133 * t) * 26.7 + Z * (s * 3.);
    } else if (raise || press) {
      double a = rad(press ? 66 + 105 * t : 9 + 79 * t),
             b = rad(press ? 174 + 2 * t : 12 + 75 * t);
      elbow = shoulder + (Z * (s * sin(a)) - Y * cos(a)) * 30.6 + X * 4;
      wrist = elbow + (Z * (s * sin(b)) - Y * cos(b)) * 26.4 + X * 4;
      width = press ? Z * s : X;
    } else if ((row || kick) && s > 0) {
      elbow = shoulder + down(kick ? -61 : -3 - 71 * t) * 31 + Z * 2;
      wrist = elbow + down(kick ? 20 - 76 * t : 1 + 5 * t) * 27;
      width = ahead(kick ? 20 - 76 * t : 1 + 5 * t);
    } else if (march) {
      double swingArm = sin(2 * pi * t) * s;
      elbow = shoulder + down(-26 * swingArm) * 30.5 + Z * (s * 4.);
      wrist = elbow + down(48 - 30 * swingArm) * 27;
    } else if (stand || (squat && !weighted)) {
      double a = stand ? 82 - 57 * t : 9 + 79 * t;
      elbow = shoulder + down(a) * 31;
      wrist = elbow + down(a + 5) * 27;
    } else if (id == "hinge" || squat) {
      elbow =
          shoulder + down(-11 * (id == "hinge" ? t : 0)) * 30.6 + Z * (s * 5.);
      wrist = elbow + down(2) * 27;
      width = X;
    } else if (sitting) {
      wrist = thighRoot + V{24, 11, s * 3.};
      elbow = midpoint(shoulder, wrist, X * (-1.) + Z * (s * .4), 31, 27);
    }
    V dir = (wrist - elbow).unit(), palm = wrist + dir * 4.8;
    if (bridge) {
      elbow = shoulder + V{30, -5, s * 6.};
      wrist = elbow + V{26.5, -4, s * 3.};
      dir = X;
      palm = wrist + X * 5;
    }
    if (push || wall || hang || ham || ((kick || row) && s < 0)) {
      V pole = wall ? Y * (-1) + Z * (.45 * s) : X * (-1) + Z * (.35 * s);
      if (push) {
        wrist = {50, 6, s * 22.};
        palm = {54, 3.2, s * 22.};
        dir = X;
      } else if (wall) {
        wrist = {69, 139, s * 21.};
        palm = {72.4, 143, s * 21.};
        dir = Y;
      } else if (hang) {
        double reach = min(1., t / .68);
        palm = mix({14, 166, s * 39.}, {0, 209, s * 29.}, reach);
        wrist = palm - Y * 5.5;
        dir = Y;
        grip = true;
        pole = Z * s;
      } else {
        palm = {ham ? 31. : 73., 93, ham ? s * 15. : -15.};
        dir = X;
        wrist = palm - X * 5 + Y * 2;
        pole = X * (-1) - Y * .3;
      }
      elbow = midpoint(shoulder, wrist, pole, 31, 27);
    }
    if (band) {
      rod(foot + X * 8 + Z * (s * 5) - Y * 8, palm, 1.15, 0xf78229);
      rod(foot + X * 8 - Y * 8, foot + X * 8 + Z * (s * 5) - Y * 8, 1.05,
          orange);
    }
    arm(shoulder, elbow, wrist, s);
    hand(palm, dir, width, grip, weighted && (!(kick || row) || s > 0));
  }
  return render(size, center, yaw, pitch, span);
}
int main(int argc, char** argv) {
  if (argc != 4) return 1;
  string name = argv[1];
  int size = stoi(argv[2]), count = stoi(argv[3]);
  for (int i = 0; i < count; i++) {
    auto rgb = pose(name.substr(0, name.find('-')), double(i) / (count - 1),
                    size, name.find("-seat") != string::npos,
                    name.find("-load") != string::npos);
    fwrite(rgb.data(), 1, rgb.size(), stdout);
  }
}
