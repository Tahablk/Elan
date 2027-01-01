// Orthographic software renderer for the exercise illustrations.
// Coordinates are centimetres. X is forward, Y up, Z the athlete's right.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>
using namespace std;
constexpr double pi = 3.141592653589793;
double rad(double angle) { return angle * pi / 180; }
double sq(double x) { return x * x; }
struct V {
  double x = 0, y = 0, z = 0;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator*(double s) const { return {x * s, y * s, z * s}; }
  double dot(V b) const { return x * b.x + y * b.y + z * b.z; }
  V cross(V b) const {
    return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x};
  }
  double length() const { return sqrt(dot(*this)); }
  V unit() const { return *this * (1 / max(1e-8, length())); }
};
const V X{1, 0, 0}, Y{0, 1, 0}, Z{0, 0, 1};
V mix(V a, V b, double t) { return a + (b - a) * t; }
V color(int c) {
  return {double(c >> 16), double((c >> 8) & 255), double(c & 255)};
}
struct Face {
  V p[3], n[3];
  int paint;
};
vector<Face> faces;
struct Ring {
  double y, rx, rz, x = 0, z = 0;
};
// Sweep elliptical cross sections through a local coordinate frame.
void lathe(V center, V u, V v, V w, int paint, const vector<Ring>& profile,
           int steps = 24) {
  vector<array<V, 2>> last(steps), row(steps);
  for (int i = 0; i < int(profile.size()); i++) {
    auto r = profile[i], prev = profile[max(0, i - 1)],
         next = profile[min(int(profile.size()) - 1, i + 1)];
    for (int j = 0; j < steps; j++) {
      double a = j * 2 * pi / steps, c = cos(a), s = sin(a);
      V p = center + v * r.y + u * (r.x + r.rx * c) + w * (r.z + r.rz * s);
      V tangent = v * (next.y - prev.y) +
                  u * (next.x - prev.x + (next.rx - prev.rx) * c) +
                  w * (next.z - prev.z + (next.rz - prev.rz) * s);
      V radial = u * (c / max(.01, r.rx)) + w * (s / max(.01, r.rz));
      V normal =
          (radial - v * (radial.dot(tangent) / max(1e-6, next.y - prev.y)))
              .unit();
      row[j] = {p, normal};
    }
    if (i)
      for (int j = 0; j < steps; j++) {
        int k = (j + 1) % steps;
        auto a = last[j], b = last[k], c = row[k], d = row[j];
        faces.push_back({{a[0], b[0], c[0]}, {a[1], b[1], c[1]}, paint});
        faces.push_back({{a[0], c[0], d[0]}, {a[1], c[1], d[1]}, paint});
      }
    last.swap(row);
  }
}
void ell(V center, V u, V v, V w, int paint, int detail = 18) {
  vector<Ring> seq;
  for (int i = 0; i <= detail / 2; i++) {
    double a = pi * (double(i) / (detail / 2) - .5);
    seq.push_back(
        {sin(a) * v.length(), cos(a) * u.length(), cos(a) * w.length()});
  }
  lathe(center, u.unit(), v.unit(), w.unit(), paint, seq, detail);
}
void ball(V at, double r, int c) { ell(at, X * r, Y * r, Z * r, c, 14); }
void rod(V a, V b, double r, int c, double end = -1, int sides = 14) {
  if (end < 0) end = r;
  V v = (b - a).unit(), w = (abs(v.z) > .94 ? X : Z).cross(v).unit(),
    u = v.cross(w);
  double len = (b - a).length();
  lathe(a, u, v, w, c,
        {{0, 0, 0},
         {.001, r, r},
         {.01, r, r},
         {len - .01, end, end},
         {len - .001, end, end},
         {len, 0, 0}},
        sides);
}
void box(V at, V size, int c) {
  for (int i = 0; i < 3; i++) {
    V axes[] = {X * size.x * .5, Y * size.y * .5, Z * size.z * .5};
    V a = axes[i], b = axes[(i + 1) % 3], d = axes[(i + 2) % 3];
    for (int s : {-1, 1}) {
      V p = at + a * s, n = a.unit() * s;
      faces.push_back({{p - b - d, p + b - d, p + b + d}, {n, n, n}, c});
      faces.push_back({{p - b - d, p - b + d, p + b + d}, {n, n, n}, c});
    }
  }
}
struct Projection {
  V center, right, up, eye;
  double scale;
  int width;
  Projection(V cen, V axis, double span, int size)
      : center(cen), eye(axis.unit()), scale(size / span), width(size) {
    right = Y.cross(eye).unit();
    up = eye.cross(right);
  }
  V project(V a) const {
    V p = (a - center) * scale;
    return {width * .5 + right.dot(p), width * .5 - up.dot(p), eye.dot(p)};
  }
};
struct Pixel {
  float depth = -1e6;
  float nx = 0, ny = 0, nz = 0;
  int paint = -1;
};
using Buffer = vector<Pixel>;
Buffer draw(const Projection& view, bool shadow) {
  int n = view.width;
  Buffer pixels(n * n);
  for (auto& f : faces) {
    V a = view.project(f.p[0]), b = view.project(f.p[1]),
      c = view.project(f.p[2]);
    int x0 = max(0, int(ceil(min({a.x, b.x, c.x})))),
        x1 = min(n - 1, int(max({a.x, b.x, c.x})));
    int y0 = max(0, int(ceil(min({a.y, b.y, c.y})))),
        y1 = min(n - 1, int(max({a.y, b.y, c.y})));
    V ab = b - a, ac = c - a;
    double det = ab.x * ac.y - ab.y * ac.x;
    if (abs(det) < 1e-8) continue;
    for (int j = y0; j <= y1; j++)
      for (int i = x0; i <= x1; i++) {
        double u = ((i - a.x) * ac.y - (j - a.y) * ac.x) / det;
        double v = ((j - a.y) * ab.x - (i - a.x) * ab.y) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        double d = a.z + u * ab.z + v * ac.z;
        auto& px = pixels[j * n + i];
        if (d < px.depth) continue;
        px.depth = d;
        if (shadow) continue;
        V normal = f.n[0] * (1 - u - v) + f.n[1] * u + f.n[2] * v;
        px.nx = normal.x;
        px.ny = normal.y;
        px.nz = normal.z;
        px.paint = f.paint;
      }
  }
  return pixels;
}
struct Shadow {
  V at;
  double rx, rz, density;
};
vector<Shadow> floorShadows;
void ground(V at, double rx, double rz, double alpha) {
  floorShadows.push_back({at, rx, rz, alpha});
}
vector<unsigned char> render(int width, V target, double yaw, double pitch,
                             double span) {
  const int n = width * 2;
  V front = X * sin(rad(yaw)) + Z * cos(rad(yaw));
  Projection view(target, front * cos(rad(pitch)) + Y * sin(rad(pitch)), span,
                  n);
  V key = (Y * 1.25 + view.eye * .65 - view.right * .8).unit();
  Projection light(target, key, span * 1.5, n);
  const Buffer pixels = draw(view, false), map = draw(light, true);
  vector<unsigned char> rgb(width * width * 3);
  V bg = color(0xeaf3ef);
  for (int y = 0; y < n; y += 2)
    for (int x = 0; x < n; x += 2) {
      V total;
      for (int k = 0; k < 4; k++) {
        int i = x + (k & 1), j = y + (k >> 1);
        const auto& px = pixels[j * n + i];
        V base = target + (view.right * (i - n * .5) + view.up * (n * .5 - j)) *
                              (1 / view.scale);
        V result = bg;
        if (px.paint == -1) {
          if (base.y < 22) {
            V p = base - view.eye * (base.y / view.eye.y);
            double shade = 0;
            for (auto& s : floorShadows) {
              V d = p - s.at;
              double f = sq(d.x / s.rx) + sq(d.z / s.rz);
              if (f < 7) shade += s.density * exp(-f);
            }
            result = bg * (1 - min(.48, shade));
          }
        } else {
          V normal = V{px.nx, px.ny, px.nz}.unit();
          V world = base + view.eye * (px.depth / view.scale);
          V l = light.project(world + normal * .38);
          double blocked = 0;
          for (int v = -3; v <= 3; v++)
            for (int u = -3; u <= 3; u++) {
              int a = int(l.x + .5 + u * 1.5), b = int(l.y + .5 + v * 1.5);
              if (a >= 0 && a < n && b >= 0 && b < n &&
                  map[b * n + a].depth > l.z + 2.7)
                blocked += 1. / 49;
            }
          double ao = 0;
          for (int r : {5, 13, 26})
            for (int a : {-r, 0, r})
              for (int b : {-r, 0, r}) {
                if (i + a < 0 || j + b < 0 || i + a >= n || j + b >= n ||
                    (!a && !b))
                  continue;
                double gap = pixels[(j + b) * n + i + a].depth - px.depth;
                if (abs(gap) > 70) continue;
                V d = view.eye * gap + view.right * a - view.up * b;
                ao +=
                    max(0., normal.dot(d.unit()) - .06) * (1. - abs(gap) / 75);
              }
          double diffuse = max(0., key.dot(normal)),
                 rim = pow(1 - clamp(normal.dot(view.eye), 0., 1.), 3.);
          double shine = pow(max(0., normal.dot((key + view.eye).unit())), 24);
          double factor =
              (.72 + .1 * normal.y + .36 * diffuse * (1 - blocked)) *
              (1 - clamp(.045 * ao, 0., .36));
          result = color(px.paint) * factor +
                   V{1, 1, 1} * (shine * 11 * (1 - blocked) + rim * 13 + 2);
        }
        total = total + result * .25;
      }
      int index = 3 * ((y / 2) * width + x / 2);
      for (double v : {total.x, total.y, total.z})
        rgb[index++] = clamp(v + .5, 0., 255.);
    }
  return rgb;
}
