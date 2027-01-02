#include "coach.hpp"
#include "extra.hpp"
// Steering angles are absolute from vertical. Contact points stay fixed during
// a rep.
vector<unsigned char> pose(string id, double t, int size, bool seated,
                           bool weighted) {
  faces.clear();
  floorShadows.clear();
  bool high=oneOf(id,{"pullup","chinup","assisted"}), low=id=="assisted", lat=id=="latband"||id=="pulldown",
   floorpress=id=="floorpress"||id=="closepress",dead=id=="deadbug",
   support=oneOf(id,{"calf","sideleg","glute","balance"}), heel=id=="calf"||id=="sitcalf",
   barbell=id=="barrdl"||id=="barrow", fly=id=="fly", split=id=="split",stretch=id=="calfstretch",
   hamstretch=id=="hamstretch", twist=id=="twist", sidebend=id=="sidebend"||id=="sidelean", plank=id=="plank";
  bool push = id == "pushup", bridge = id == "bridge", row = id == "row",
       kick = id == "triceps", wall = id == "wall", stand = id == "chair",
       squat = id == "squat"||id=="wide", ham = id == "hamstring", hang = id == "hang",
       roll = id == "roll", march = id == "warm", press = id == "press"||id=="reach",
       raise = id == "raise", band = id == "band", curl = id == "curl" || band ||id=="hammer";
  bool bench=id=="barbench"||id=="dbbench", cablepress=id=="cablepress";
  bool machine=oneOf(id,{"chestmachine","rowmachine","shouldermachine","legpress","legextension","legcurl","abductor","adductor"});
  bool pulley=id=="pushdown"||id=="cablecurl";
  bool sitting = machine||lat||twist||sidebend||hamstretch||oneOf(id,{"sithinge","kneesin","sitmarch","seatedrow","wrist","sitcalf","reach","scapula","open"})||seated || id == "leg" || id == "ankle";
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
    if(machine){
      box({-37,38,0},{37,6,43},navy);
      box({-54,70,0},{6,64,39},navy);
      rod({-39,0,0},{-39,37,0},5,metal);
      box({-28,2,0},{75,4,43},metal);
      yaw=oneOf(id,{"abductor","adductor"})?68:22;
      pitch=oneOf(id,{"abductor","adductor"})?27:9;
    }else chair(-45, 0, true);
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
  if (id=="sithinge") bend=1+25*t;
  if (id=="kneesin"){yaw=75;pitch=18;}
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
  if(id=="wide"||id=="pullapart"||sidebend||twist||id=="open"||id=="shrug")yaw=74;
  if(id=="hammer")yaw=48;
  if(id=="frontlift")yaw=32;
  if(id=="sitcalf"||id=="wrist"){span=118;center={-13,48,0};}
  if(lat){span=191;center={-29,85,0};yaw=61;}
  if(id=="seatedrow"){center={-5,70,0};yaw=27;span=171;}
  if(fly||barbell){double h=id=="barrdl"?t:1; shin=6*h;thigh=33*h;bend=53*h;yaw=fly?48:25;}
  if(support){chair(52,0,true);yaw=id=="sideleg"?-46:14;center.x=7;}
  if(split){chair(20,-54,true);center.x=8;}
  if(stretch||plank){yaw=-12;bend=plank?14+3*t:5+4*t;shin=bend;thigh=-bend;center.x=21;box({72,96,0},{6,192,87},0xb5cdc6);}
  if(hamstretch){bend=3+18*t;center.x=-4;span=178;}
  if(machine){center.x=-8; span=176;}
  if(id=="shouldermachine"){span=204;center.y=85;yaw=48;}
  if(pulley){rod({63,0,0},{63,184,0},3,metal);box({60,3,0},{32,6,55},navy);center.x=18;}
  V ankle = {0, 9+(id=="calf"?6.6*t:0), 0};
  V knee = ankle + axis(shin) * 42;
  V hip = knee + axis(-thigh) * 44;
  if(high){
    double y=low?174:211;hip={-9*t, y-116+ (low?36:50)*t,0};span=low?210:259;center.y=low?92:115;yaw=55;
    knee=hip+down(0)*44;ankle=knee-Y*42;
    if(low){ankle={0,9,0};knee=midpoint(hip,ankle,X,44,42);}
    rod({11,y,-67},{11,y,67},2,shoe);
    for(int s:{-1,1})rod({11,0,s*66.},{11,y,s*66.},2.4,metal);
  }
  if(split){hip={0,89-19*t,0};}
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
  if(bench){
    bend=-90;
    hip={5,55,0};
    ankle={54,9,0};
    knee=midpoint(hip,ankle,Y,44,42);
    box({-35,40,0},{111,6,30},navy);
    for(double x:{-72.,8.}){box({x,19,0},{6,37,8},metal);box({x,2,0},{10,4,50},metal);}
    if(id=="barbench")for(double s:{-1.,1.}){
      box({-75,55,s*49},{5,109,5},metal);
      box({-70,106,s*49},{12,3,5},metal);
      box({-46,62,s*49},{58,3,5},metal);
      box({-51,2,s*49},{76,4,9},metal);
    }
    center={-9,60,0};span=221;yaw=26;pitch=12;
  }
  if(cablepress){
    center.x=3;yaw=34;
    for(double s:{-1.,1.})box({-56,86,s*49},{6,172,6},navy);
  }
  if (bridge||floorpress||dead) {
    V upper = {-48, 12.5, 0};
    bend = -90 - (bridge?27*t:0);
    hip = upper - axis(bend) * 54;
    ankle = {58, 9, 0};
    knee = midpoint(hip, ankle, Y, 44, 42);
    center = {3, 29, 0};
    span = 193;
    yaw = 9;
    pitch = 9;
    ground(upper - X * 10, 36, 26, .17);
  }
  if (push || bridge||floorpress||dead) {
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
  if(id=="shrug")lift=6*t;
  int bodyFirst=faces.size();
  body(hip, bend, lift, bridge||floorpress||dead||bench);
  if(twist||sidebend)rotateTorso(bodyFirst,hip,(twist?36:19)*t,twist);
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
    if(id=="kneesin"){
      double a=rad(20-23*t);
      k=thighRoot+(X*cos(a)+Z*(s*sin(a)))*44;
      foot=k-Y*42;
    }
    if(cablepress){foot={s*24.,9,s*11.};k=midpoint(thighRoot,foot,X,44,42);}
    if(id=="wide"){foot.z=s*29.;k.z=s*22.;}
    if(id=="sitmarch"&&s>0){k=thighRoot+down(90+28*t)*44+Z*2;foot=k-Y*42;}
    if(dead){k=thighRoot+axis(s>0?27*t:0)*44;foot=k+ahead(s>0?58*t:0)*42;shoeAngle=-70+40*t;}
    if(heel){shoeAngle=31*t;foot.y=9+6.6*t;foot.x+=6*t;}
    if(id=="glute"&&s>0){k=thighRoot+down(-20*t)*44+Z*2;foot=k+down(-24*t)*42;}
    if(id=="sideleg"&&s>0){V out=Z*sin(rad(27*t))-Y*cos(rad(27*t));k=thighRoot+out*44+Z*2;foot=k+out*42;}
    if(id=="balance"&&s>0){foot=k+down(-34*t)*42;shoeAngle=-28*t;}
    if(hamstretch&&s>0){foot=k+down(50)*42-Y*9;foot.y=12;k=midpoint(thighRoot,foot,Y,44,42);shoeAngle=-38;}
    if(split||stretch){foot={s>0?32.:-29.,s<0&&split?18.:9.,s*13.};k=midpoint(thighRoot,foot,X,44,42);if(s<0&&split)shoeAngle=38;}
    if(id=="legpress"){
      foot={19+24*t,28,s*13.};
      k=midpoint(thighRoot,foot,Y,44,42);
      shoeAngle=-70;
      if(s>0){
        box({foot.x+13,32,0},{4,46,54},navy);
        rod({-6,9,0},{63,9,0},3,metal);
      }
    }
    if(id=="legextension"||id=="legcurl"){
      double a=id=="legcurl"?76-79*t:3+73*t;
      foot=k+down(a)*42;shoeAngle=-a*.78;
      V pad=k+down(a)*34+ahead(a)*(id=="legcurl"?-9:9);
      rod(pad,pad-Z*pad.z,5,navy);
      rod(pad,pad+Z*(s*12),5,navy);
      rod(pad+Z*(s*12),k+Z*(s*13),1.6,metal);
    }
    if(id=="abductor"||id=="adductor"){
      double a=rad(5+32*(id=="abductor"?t:1-t));
      k=thighRoot+(X*cos(a)+Z*(s*sin(a)))*44;
      foot=k-Y*42;
      V pad=k-X*7+Z*((id=="abductor"?1:-1)*s*10);
      box(pad,{14,18,4},navy);rod(pad-Y*8,{-32,17,0},2,metal);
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
    if(id=="hammer")width=ahead(5+133*t);
    if(id=="shrug"){elbow=shoulder+down(4)*31+Z*(s*6);wrist=elbow+down(6)*27;width=X;}
    if(id=="frontlift"){elbow=shoulder+down(7+78*t)*31;wrist=elbow+down(12+78*t)*27;}
    if(fly||id=="pullapart"){
      double a=rad(12+60*t);
      V front=fly?down(0):X;
      elbow=shoulder+(front*cos(a)+Z*(s*sin(a)))*31;
      wrist=elbow+(front*cos(a-.18)+Z*(s*sin(a-.18)))*27;
      if(fly)width=X;
      else rod(wrist,wrist-Z*wrist.z,1.3,orange);
    }
    if(id=="barrow"||id=="barrdl"){
      double a=id=="barrow"?t:0;
      elbow=shoulder+down(-8-58*a)*31;wrist=elbow+down(3+17*a)*27;
    }
    if(bench){
      double lift=54-26*t;
      wrist=shoulder+Y*lift+X*(3+7*t)+Z*(s*(id=="barbench"?14.:4.+14*t));
      elbow=midpoint(shoulder,wrist,X*.68+Z*(s*.76),31,27);
      width=Z;
    }
    if(cablepress){
      wrist=shoulder+X*(15+39*t)-Y*5+Z*(s*(9-14*t));
      elbow=midpoint(shoulder,wrist,Z*(s*.77)-Y*.8,31,27);
      V handle=wrist+X*4;
      rod(handle-Y*6,handle+Y*6,2,navy);
      rod(handle,{-56,136,s*49.},.7,orange);grip=true;
    }
    if(floorpress){
      double a=rad(4+78*t),side=id=="closepress"?.22:.78;
      elbow=shoulder+(Z*(s*side)+X*sqrt(1-side*side))*cos(a)*31+Y*sin(a)*31;
      wrist=elbow+Y*27; width=id=="closepress"?X:Z;
    }
    if(dead){elbow=shoulder+X*30-Y*5+Z*(s*6);wrist=elbow+X*27-Y*4;}
    if(id=="wrist"){elbow=hip+V{6,14,s*17.};wrist=elbow+X*27;}
    if(id=="open"){elbow=shoulder+down(-26*t)*29+Z*(s*(4+9*t));wrist=elbow+down(-24*t)*26+Z*(s*(1+7*t));}
    if(id=="scapula"){elbow=shoulder+down(19-43*t)*31+Z*(s*5);wrist=elbow+X*27;}
    if(sidebend){elbow=shoulder+down(4)*31+Z*(s*6);wrist=elbow+down(12)*27;}
    if(id=="sithinge"){wrist=hip+V{24+14*t,7,s*12.};elbow=midpoint(shoulder,wrist,X*(-1)+Z*s,31,27);}
    if(twist){wrist=hip+V{16,46,-7.*s};elbow=midpoint(shoulder,wrist,X-Y,31,27);}
    if(id=="seatedrow"){elbow=shoulder+down(80-117*t)*31+Z*(s*3);wrist=elbow+down(91)*27;rod(wrist,{81,96,0},1.15,orange);}
    if(split&&s<0){wrist={-3,95,-42};elbow=midpoint(shoulder,wrist,X*(-1),31,27);}
    if(plank||stretch){wrist=plank?V{65,145,s*21.}:V{62,135,s*23.};elbow=plank?V{65,118,s*21.}:midpoint(shoulder,wrist,Y*(-1),31,27);}
    if(high||lat){
      double spread=id=="chinup"?19:32;
      V target=high?V{11,low?174.:211.,s*spread}:V{-26,158-53*t,s*34.};
      wrist=target-Y*5;elbow=midpoint(shoulder,wrist,(id=="chinup"?X*(-1):Z*s-X*.55)-Y,31,27);grip=true;
      if(lat){if(id=="latband")rod(target,{-26,177,0},1.1,orange);
      else{rod(target,target-Z*target.z,1.8,shoe);rod(target-Z*target.z,{-26,177,0},1.1,metal);}}
    }
    if(id=="rowmachine"||id=="chestmachine"){
      double f=id=="rowmachine"?1-t:t;
      wrist=shoulder+X*(23+33*f)-Y*5+Z*(s*4);
      elbow=midpoint(shoulder,wrist,Z*(s*.68)-Y,31,27);
      V handle=wrist+X*5;
      rod(handle-Y*9,handle+Y*9,2,navy);
      rod(handle-Y*9,{28,12,s*25.},1.6,metal);
      grip=true;
    }
    if(id=="shouldermachine"){
      wrist=shoulder+Y*(23+32*t)+Z*(s*(15-8*t))+X*4;
      elbow=midpoint(shoulder,wrist,Z*s-Y*.4,31,27);
      V handle=wrist+Y*5;
      rod(handle-Z*(s*8),handle+Z*(s*8),2,navy);
      rod(handle+Z*(s*8),{-53,106,s*38.},1.7,metal);
      grip=true;
    }
    if(pulley){
      elbow=shoulder+down(10)*30;
      wrist=elbow+down(id=="pushdown"?94-81*t:10+118*t)*27-Z*(s*5);
      grip=true;
    }
    V dir = (wrist - elbow).unit(), palm = wrist + dir * 4.8;
    if(pulley){
      rod(palm,palm-Z*palm.z,1.8,shoe);
      rod(palm-Z*palm.z,{63,id=="pushdown"?183.:7.,0},.8,orange);
    }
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
    if(high||lat){dir=Y;palm=wrist+Y*5;if(id=="chinup")width=Z*(-s);}
    if(id=="wrist"){dir=ahead(14-57*t);palm=wrist+dir*6;}
    if(id=="barbench"){
      palm=wrist+Y*5;dir=Y;grip=true;
      rod(palm,palm-Z*palm.z,1.7,metal);rod(palm,palm+Z*(s*49),1.7,metal);
      rod(palm+Z*(s*28),palm+Z*(s*35),14,navy);
    }
    if(barbell){rod(palm,palm-Z*palm.z,1.7,metal);rod(palm+Z*(s*3),palm+Z*(s*29),1.7,metal);rod(palm+Z*(s*18),palm+Z*(s*24),12,navy);grip=true;}
    if(support){palm={31,93,s*15.};dir=X;wrist=palm-X*5+Y*2;elbow=midpoint(shoulder,wrist,X*(-1)-Y*.3,31,27);}
    int armFirst=faces.size();
    arm(shoulder, elbow, wrist, s);
    hand(palm, dir, width, grip, weighted && (!(kick || row) || s > 0));
    if(twist||sidebend)rotateTorso(armFirst,hip,(twist?36:19)*t,twist);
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
