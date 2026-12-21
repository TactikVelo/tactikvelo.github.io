import Toybox.Lang;
import Toybox.Math;

// Un único reloj por salida. Los avisos son visuales, no confirman ingestas.
// El intervalo se reinicia al mostrar el aviso, nunca en cada repintado.
class IntakeTracker {
    var count as Number = 0;
    var ageMs as Number = 0;
    var showMs as Number = 0;
    var baseKj as Float = 0.0;
    var missing as Boolean = false;
    var previousTimer as Number?;
    var previousElapsed as Number?;

    // El primer dato fija el origen incluso al activar el campo tarde.
    // Una pausa conserva el intervalo ganado sin sumar tiempo detenido.
    function detach() as Void {
        previousTimer=null;previousElapsed=null;
    }
    function clockStep(ms as Number?,timer as Number?) as Number {
        if(timer!=null && timer<0){timer=null;}
        var dt=0;
        if(timer!=null && previousTimer!=null){dt=timer-previousTimer;}
        else if(ms!=null && previousElapsed!=null){dt=ms-previousElapsed;}
        previousTimer=timer;previousElapsed=ms;
        return dt>0?dt:0;
    }
    function pending(spec as WorkPlan) as Boolean {
        return showMs>0 || count<spec.count;
    }
    function limitMs(spec as WorkPlan) as Number {
        var minutes=count==0?spec.firstMin:spec.everyMin;
        if(spec.mode==2){return minutes*60000;}
        var backup=spec.backupMin<10?10:spec.backupMin;
        if(missing && minutes<backup){return minutes*60000;}
        return backup*60000;
    }
    function remainingKj(spec as WorkPlan,actual as Float) as Float {
        return (count==0?spec.firstKj:spec.everyKj)-(actual-baseKj);
    }
    function advance(spec as WorkPlan,dt as Number,actual as Float,allow as Boolean,hold as Number) as Void {
        // dt mide solo marcha. Al salir de una parada, dt=0 permite
        // mostrar una toma aplazada justo al entrar en el control.
        if(dt<0 || spec.mode==0){return;}
        if(showMs>0){showMs=showMs>dt?showMs-dt:0;}
        if(count>=spec.count){return;}
        ageMs+=dt;
        if(!allow){return;}
        // Un hueco de potencia invalida solo este intervalo. No se asigna
        // trabajo ficticio al hueco ni se generan avisos en cascada.
        if(ageMs>=limitMs(spec) ||
           (spec.mode==1 && !missing && ageMs>=600000 && remainingKj(spec,actual)<=0)){
            count++;ageMs=0;baseKj=actual;missing=false;showMs=hold;
        }
    }
    function title(spec as WorkPlan) as String {
        if(showMs>0){return "COMIDA "+count.format("%d")+"/"+spec.count.format("%d");}
        return spec.mode==1 && missing?"COMIDA RELOJ":"COMIDA EN";
    }
    function countdown(spec as WorkPlan,actual as Float) as String {
        if(showMs>0){return "AHORA";}
        if(count>=spec.count){return "--";}
        var wait=limitMs(spec)-ageMs;
        if(spec.mode==1 && !missing){
            var kj=remainingKj(spec,actual);
            // Al alcanzar los kJ antes de 10 min, queda el mínimo temporal.
            // También se anticipa el último minuto del respaldo por reloj.
            if(kj>0 && wait>60000){return Math.ceil(kj).toNumber().format("%d")+" kJ";}
            if(kj<=0 && wait>600000-ageMs){wait=600000-ageMs;}
        }
        if(wait<=0){return "AL SALIR";}
        return ((wait+59999)/60000).format("%d")+" MIN";
    }
}
