import Toybox.Lang;
import Toybox.Math;

// Bloque K1 opcional. Los nudos compactos guardan [metros, kJ, ...].
// A igual distancia, el trabajo previsto es independiente del tiempo real.
class WorkPlan {
    var mode as Number = 0;
    var firstKj as Number = 0;
    var everyKj as Number = 0;
    var firstMin as Number = 0;
    var everyMin as Number = 0;
    var backupMin as Number = 0;
    var count as Number = 0;
    var budget as Number = 0;
    var points as Array<Number> = [];

    function plannedKj(d as Float) as Float {
        var last=points.size()-2;
        if(d<=0){return 0.0;}
        if(d>=points[last]){return points[last+1].toFloat();}
        var i=0, hi=last;
        while(hi-i>2){
            var mid=((i+hi)/4)*2;
            if(points[mid]<=d){i=mid;}else{hi=mid;}
        }
        var fraction=(d-points[i])/(points[i+2]-points[i]);
        return points[i+1]+fraction*(points[i+3]-points[i+1]);
    }
}

// TD1 y TD2 usan W para agua. TD3 separa bebida (D) y recarga (R).
class DisplaySettings {
    var work as WorkPlan?;
    var layout as Number = 0;
    var climbRanges as Array<Number> = [];
    function activeClimb(d as Float) as Number {
        if(layout<2){return -1;}
        for(var i=0;i<climbRanges.size();i+=2){
            if(d>=climbRanges[i] && d<climbRanges[i+1]){return i;}
        }
        return -1;
    }
    function nextTop(d as Float) as Number? {
        for(var i=1;i<climbRanges.size();i+=2){if(climbRanges[i]>d){return climbRanges[i];}}
        for(var j=0;j<summits.size();j++){if(summits[j]>d){return summits[j];}}
        return null;
    }
    var mapFields as Array<Number> = [0,1,2];
    var fields as Array<Number> = [0,0];
    var dark as Boolean = true;
    var splitWater as Boolean = false;
    var profile as Array<Number> = [];
    var cues as Array<Array<Number>> = [];
    var ascent as Array<Number> = [];
    var knots as Array<Number> = [];
    var summits as Array<Number> = [];
    function load(code as String, route as RacePlan) as Boolean {
        var n=code.length();
        var td2=code.find("TD2")==0;
        var td3=code.find("TD3")==0;
        if(n<13 || n>837 || (!td2 && !td3 && code.find("TD1")!=0) ||
            !(code.substring(3,6) as String).equals(route.id)){return false;}
        var chars=code.toUtf8Array();
        if(chars.size()!=n){return false;}
        var sum=0;
        for(var i=0;i<n;i++){
            var c=chars[i];
            if(c>=48 && c<=57){chars[i]=c-48;}
            else if(c>=65 && c<=90){chars[i]=c-55;}
            else{return false;}
            if(i<n-3){sum=(sum*31+c)%46656;}
        }
        if(value(chars,n-3,3)!=sum || chars[6]>8 || chars[7]>8 ||
            (chars[6]!=0 && chars[6]==chars[7]) || (chars[8]!=13 && chars[8]!=21) || chars[9]>1){return false;}
        var start=chars[9]==1?34:10;
        var end=n-3;
        if(end<start){return false;}
        var profileEnd=start;
        var band=[0,1,2] as Array<Number>;
        if(start<end && chars[start]==22){
            if(td3 || start+4>end){return false;}
            band=[chars[start+1],chars[start+2],chars[start+3]];
            if(band[0]>7 || band[1]>7 || band[2]>7 || band[0]==band[1] ||
               band[1]==band[2] || band[0]==band[2]){return false;}
            start+=4;
        }
        var view=0, ranges=[] as Array<Number>;
        if(start<end && chars[start]==31){
            if(td3 || start+4>end){return false;}
            view=chars[start+1];var count=value(chars,start+2,2);
            start+=4;
            if(view<1 || view>3 || count>40 || start+8*count>end){return false;}
            var lastTop=0;
            for(var k=0;k<count;k++){
                var foot=value(chars,start,4),top=value(chars,start+4,4);
                if(foot<lastTop || top<=foot || top>route.distance){return false;}
                ranges.add(foot);ranges.add(top);lastTop=top;start+=8;
            }
        }
        var strategy=null as WorkPlan?;
        if(start<end && chars[start]==20){
            if(td3){return false;}
            strategy=readWork(chars,start,end,route.distance);
            if(strategy==null){return false;}
            start+=23+4*strategy.points.size();
        }
        var cueEnd=start;
        // TD2 exige terreno A o B. TD3 permite omitirlo y solo admite B.
        while(cueEnd<end){
            var tag=chars[cueEnd];
            if((td2 && tag==10) || ((td2 || td3) && tag==11)){break;}
            cueEnd+=5;
        }
        if(cueEnd>end || (cueEnd-start)/5>160 || (td2 && cueEnd==end)){return false;}
        var asc=[] as Array<Number>;
        var positions=[] as Array<Number>;
        var tops=[] as Array<Number>;
        if(cueEnd<end){
            // A: 24 puntos equidistantes. B: pares distancia/ascenso adaptativos.
            var adaptive=chars[cueEnd]==11;
            if(cueEnd+3>end){return false;}
            var size=adaptive?value(chars,cueEnd+1,2):24;
            var offset=cueEnd+(adaptive?3:1);
            var countAt=offset+size*(adaptive?8:4)+1;
            if(size<2 || size>56 || countAt+2>end || chars[countAt-1]!=12){return false;}
            var lastAscent=-1;
            var previous=-1;
            for(var j=0;j<size;j++){
                if(adaptive){
                    var point=value(chars,offset,4);
                    if(point<=previous || (j==0 && point!=0) || (j==size-1 && point!=route.distance)){return false;}
                    positions.add(point);
                    previous=point;
                    offset+=4;
                }
                var meters=value(chars,offset,4);
                if(meters<lastAscent || (j==0 && meters!=0)){return false;}
                asc.add(meters);
                lastAscent=meters;
                offset+=4;
            }
            var count=value(chars,countAt,2);
            if(count>160 || countAt+2+count*4!=end){return false;}
            var lastTop=0;
            for(var i=countAt+2;i<end;i+=4){
                var summit=value(chars,i,4);
                if(summit<=lastTop || summit>route.distance){return false;}
                tops.add(summit);lastTop=summit;
            }
        }
        var p=[] as Array<Number>;
        for(var j=10;j<profileEnd;j++){p.add(chars[j]);}
        var decoded=[] as Array<Array<Number>>;
        var last=-1;var lastF=-1;var lastW=-1;var lastD=-1;var lastR=-1;
        for(var k=start;k<cueEnd;k+=5){
            var typ=chars[k];var d=value(chars,k+1,4);
            if(d<last || d>=route.distance){return false;}
            if(typ==15 && d!=lastF){lastF=d;}
            else if(!td3 && typ==32 && d!=lastW){lastW=d;}
            else if(td3 && typ==13 && d!=lastD){lastD=d;}
            else if(td3 && typ==27 && d!=lastR){lastR=d;}
            else{return false;}
            decoded.add([typ,d]);last=d;
        }
        layout=view;climbRanges=ranges;work=strategy;mapFields=band;splitWater=td3;
        fields=[chars[6],chars[7]];dark=chars[8]==13;profile=p;cues=decoded;ascent=asc;knots=positions;summits=tops;
        return true;
    }
    // Leer en un objeto temporal. Un TD dañado nunca sustituye parte
    // de una estrategia válida y un TD antiguo elimina K al cargarlo.
    private function readWork(chars as Array<Number>,i as Number,end as Number,distance as Number) as WorkPlan? {
        if(i+23>end || chars[i+1]!=1){return null;}
        var spec=new WorkPlan();
        spec.mode=chars[i+2];
        spec.firstKj=value(chars,i+3,3);
        spec.everyKj=value(chars,i+6,3);
        spec.firstMin=value(chars,i+9,2);
        spec.everyMin=value(chars,i+11,2);
        spec.backupMin=value(chars,i+13,2);
        spec.count=value(chars,i+15,2);
        spec.budget=value(chars,i+17,4);
        var size=value(chars,i+21,2);
        i+=23;
        if(spec.mode>2 || spec.firstKj<1 || spec.firstKj>3000 || spec.everyKj<1 || spec.everyKj>3000 ||
           spec.firstMin<1 || spec.firstMin>180 || spec.everyMin<1 || spec.everyMin>180 ||
           spec.backupMin<1 || spec.backupMin>180 || spec.count>160 || (spec.mode==0 && spec.count!=0) ||
           spec.budget>99999 || size<2 || size>40 || i+8*size>end){return null;}
        var previous=-1, lastKj=0;
        for(var j=0;j<size;j++){
            var d=value(chars,i,4), kj=value(chars,i+4,4);
            if(d<=previous || kj<lastKj || (j==0 && (d!=0 || kj!=0))){return null;}
            spec.points.add(d);spec.points.add(kj);
            previous=d;lastKj=kj;i+=8;
        }
        if(previous!=distance){return null;}
        return spec;
    }
    function liveFood() as Boolean {
        var spec=work;
        return spec!=null && spec.mode!=0;
    }
    function ascentRemaining(d as Float, distance as Number) as Number? {
        var last=ascent.size()-1;
        if(last<1 || distance<=0){return null;}
        if(d<=0){return ascent[last];}
        if(d>=distance){return 0;}
        var index=0;
        var fraction=0.0;
        if(knots.size()>0){
            while(index+1<last && knots[index+1]<=d){index++;}
            fraction=(d-knots[index])/(knots[index+1]-knots[index]);
        }else{
            var position=23.0*d/distance;
            index=Math.floor(position).toNumber();
            if(index>=last){return 0;}
            fraction=position-index;
        }
        var completed=ascent[index]+fraction*(ascent[index+1]-ascent[index]);
        return Math.floor(ascent[last]-completed+0.5).toNumber();
    }
    function climbsRemaining(d as Float) as Number? {
        if(ascent.size()<2){return null;}
        var count=0;
        for(var i=0;i<summits.size();i++){if(summits[i]>d){count++;}}
        return count;
    }
    private function value(chars as Array<Number>,i as Number,n as Number) as Number {
        var out=0;for(var j=i;j<i+n;j++){out=out*36+chars[j];}return out;
    }
    function nextCue(typ as Number, d as Float) as Number? {
        for(var i=0;i<cues.size();i++){var c=cues[i];if(c[0]==typ && c[1]>=d){return c[1];}}
        return null;
    }
}
