// Avisos de puntos del plan por GPS. No equivalen a ingestas.
// El móvil no conoce potencia real; nunca convierte distancia en trabajo medido.
export function createRouteReminders(meals, {grace=100, holdMs=15000}={}) {
  let index=0, previous=null, active=null, until=0;
  const upcoming = d => meals.findIndex(m=>m.d>=d);
  function snapshot(d, now, following) {
    if (!following) {
      const i=upcoming(d);
      return {index:i, active:false, emitted:null, meal:i<0?null:meals[i]};
    }
    const show=active!==null && now<until;
    const i=show?active:index<meals.length?index:-1;
    return {index:i, active:show, expiresAt:show?until:null, meal:i<0?null:meals[i]};
  }
  return {
    preview(d) {return snapshot(d,0,false);},
    update(d, now) {
      if(!Number.isFinite(d)||!Number.isFinite(now))return snapshot(0,0,false);
      // Al iniciar a mitad de ruta o tras una pérdida de GPS, descartar puntos
      // anteriores. Una recuperación de señal no emite una cascada de avisos.
      if(previous===null) while(index<meals.length && meals[index].d<d-grace)index++;
      else d=Math.max(previous,d);
      previous=d;
      let reached=-1;
      while(index<meals.length && meals[index].d<=d+1){
        if(meals[index].d>=d-grace)reached=index;
        index++;
      }
      if(reached>=0 && !(active!==null && now<until)){
        active=reached;until=now+holdMs;
        return {...snapshot(d,now,true),emitted:reached};
      }
      return {...snapshot(d,now,true),emitted:null};
    },
    current(d,now) {return snapshot(d,now,true);},
    suspend() {previous=null;active=null;until=0;}
  };
}
