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
    // Buscar la siguiente cima en O(log n), también en recorridos muy largos.
    private function upperTop(list as Array<Number>,d as Float,stride as Number) as Number {
        var lo=0,hi=list.size()/stride;
        while(lo<hi){
            var mid=(lo+hi)/2;
            if(list[mid*stride+stride-1]<=d){lo=mid+1;}else{hi=mid;}
        }
        return lo*stride;
    }
    function activeClimb(d as Float) as Number {
        if(layout<2){return -1;}
        var i=upperTop(climbRanges,d,2);
        return i<climbRanges.size() && d>=climbRanges[i]?i:-1;
    }
    function nextTop(d as Float) as Number? {
        var i=upperTop(climbRanges,d,2);
        if(i<climbRanges.size()){return climbRanges[i+1];}
        var j=upperTop(summits,d,1);
        return j<summits.size()?summits[j]:null;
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
        var compactView=false;
        if(start<end && chars[start]==31){
            if(td3 || start+4>end){return false;}
            view=chars[start+1];
            compactView=view>=4 && view<=6;
            if(view<1 || view>6){return false;}
            if(compactView){
                if(start+5>end){return false;}
                var step=positionStep(chars[start+2]);
                var count=value(chars,start+3,2);
                start+=5;
                if(step==0 || count<1 || start+2*count>end){return false;}
                view-=3;
                var prevUnits=0;var lastTop=0;
                for(var k=0;k<count;k++){
                    var gap=readDelta(chars,start,end);
                    if(gap==null){return false;}
                    var len=readDelta(chars,gap[1],end);
                    if(len==null){return false;}
                    var footUnits=prevUnits+gap[0],topUnits=footUnits+len[0];
                    var foot=expandPosition(footUnits,step,route.distance);
                    var top=expandPosition(topUnits,step,route.distance);
                    if(foot<lastTop || top<=foot || top>route.distance){return false;}
                    ranges.add(foot);ranges.add(top);lastTop=top;prevUnits=topUnits;start=len[1];
                }
            }else{
                var count=value(chars,start+2,2);
                start+=4;
                if(count>40 || start+8*count>end){return false;}
                var lastTop=0;
                for(var k=0;k<count;k++){
                    var foot=value(chars,start,4),top=value(chars,start+4,4);
                    if(foot<lastTop || top<=foot || top>route.distance){return false;}
                    ranges.add(foot);ranges.add(top);lastTop=top;start+=8;
                }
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
            var suffix=offset+size*(adaptive?8:4);
            if(size<2 || size>56 || suffix>=end){return false;}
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
            if(chars[suffix]==16){ // G: cimas compartidas con los rangos V compactos.
                if(td3 || !compactView || ranges.size()==0 || suffix+1!=end){return false;}
                for(var j=1;j<ranges.size();j+=2){tops.add(ranges[j]);}
            }else if(chars[suffix]==14){ // E: lista de cimas delta-codificada.
                if(td3 || suffix+4>end){return false;}
                var step=positionStep(chars[suffix+1]);
                var count=value(chars,suffix+2,2);
                var at=suffix+4;
                if(step==0 || count<1 || at+count>end){return false;}
                var units=0;var lastTop=0;
                for(var j=0;j<count;j++){
                    var delta=readDelta(chars,at,end);
                    if(delta==null || delta[0]==0){return false;}
                    units+=delta[0];at=delta[1];
                    var top=expandPosition(units,step,route.distance);
                    if(top<=lastTop || top>route.distance){return false;}
                    tops.add(top);lastTop=top;
                }
                if(at!=end){return false;}
            }else{
                if(chars[suffix]!=12 || suffix+3>end){return false;}
                var count=value(chars,suffix+1,2);
                if(count>160 || suffix+3+count*4!=end){return false;}
                var lastTop=0;
                for(var i=suffix+3;i<end;i+=4){
                    var summit=value(chars,i,4);
                    if(summit<=lastTop || summit>route.distance){return false;}
                    tops.add(summit);lastTop=summit;
                }
            }
        }
        var p=[] as Array<Number>;
        for(var j=10;j<profileEnd;j++){p.add(chars[j]);}
        var decoded=[] as Array<Array<Number>>;
        var last=-1;var lastF=-1;var lastW=-1;var lastD=-1;var lastR=-1;var lastQ=-1;var lastH=-1;
        for(var k=start;k<cueEnd;k+=5){
            var typ=chars[k];var d=value(chars,k+1,4);
            if(d<last || d>=route.distance){return false;}
            if(typ==15 && d!=lastF){lastF=d;}
            else if(!td3 && typ==32 && d!=lastW){lastW=d;}
            else if(!td3 && typ==26 && d!=lastQ){lastQ=d;}
            else if(!td3 && typ==17 && d!=lastH){lastH=d;}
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
        return summits.size()-upperTop(summits,d,1);
    }
    // v55: pasos de cuantización y enteros variables, idénticos al emisor web.
    private function positionStep(index as Number) as Number {
        if(index==0){return 1;}if(index==1){return 5;}if(index==2){return 10;}
        if(index==3){return 25;}if(index==4){return 50;}return 0;
    }
    private function expandPosition(units as Number,step as Number,distance as Number) as Number {
        if(units<0 || units>(distance+step-1)/step){return -1;}
        var pos=units*step;
        return pos>distance?distance:pos;
    }
    private function readDelta(chars as Array<Number>,at as Number,end as Number) as Array<Number>? {
        var n=0,factor=1;
        for(var k=0;k<5 && at<end;k++){
            var digit=chars[at];at++;
            n+=(digit%18)*factor;
            if(digit<18){
                if(k>0 && digit==0){return null;}
                return [n,at];
            }
            factor*=18;
        }
        return null;
    }
    private function value(chars as Array<Number>,i as Number,n as Number) as Number {
        var out=0;for(var j=i;j<i+n;j++){out=out*36+chars[j];}return out;
    }
    function nextCue(typ as Number, d as Float) as Number? {
        for(var i=0;i<cues.size();i++){var c=cues[i];if(c[0]==typ && c[1]>=d){return c[1];}}
        return null;
    }
}
