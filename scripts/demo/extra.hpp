// Home exercises. Keep the floor, seat and bar fixed while limbs move.
bool oneOf(string id,initializer_list<string> ids){return find(ids.begin(),ids.end(),id)!=ids.end();}
void rotateTorso(int first,V hip,double angle,bool twist){
 double a=rad(angle);
 auto turn=[&](V v){
 double d=twist?v.x:v.y;
 double value=d*cos(a)-v.z*sin(a);
 v.z=d*sin(a)+v.z*cos(a);
 if(twist)v.x=value;else v.y=value;
 return v;};
 for(size_t j=first;j<faces.size();++j)for(int k=0;k<3;++k){
 auto &p=faces[j].p[k];p=hip+turn(p-hip);auto &n=faces[j].n[k];n=turn(n);}
}
