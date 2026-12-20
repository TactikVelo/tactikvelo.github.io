import Toybox.Lang;
import Toybox.Math;

// TD1 conserva las preferencias; TD2 añade ascenso acumulado y cimas.
class DisplaySettings {
    var fields as Array<Number> = [0,0];
    var dark as Boolean = true;
    var profile as Array<Number> = [];
    var cues as Array<Array<Number>> = [];
    var ascent as Array<Number> = [];
    var summits as Array<Number> = [];
    function load(code as String, route as RacePlan) as Boolean {
        var n=code.length();
        var terrain=code.find("TD2")==0;
        if(n<13 || n>837 || (!terrain && code.find("TD1")!=0) ||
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
        if(value(chars,n-3,3)!=sum || chars[6]>7 || chars[7]>7 ||
            (chars[6]!=0 && chars[6]==chars[7]) || (chars[8]!=13 && chars[8]!=21) || chars[9]>1){return false;}
        var start=chars[9]==1?34:10;
        var end=n-3;
        if(end<start){return false;}
        var cueEnd=start;
        // A no es un tipo F/W y solo se reconoce al inicio de un registro.
        while(cueEnd<end && !(terrain && chars[cueEnd]==10)){cueEnd+=5;}
        if(cueEnd>end || (cueEnd-start)/5>160 || (terrain && cueEnd>=end)){return false;}
        var asc=[] as Array<Number>;
        var tops=[] as Array<Number>;
        if(terrain){
            var countAt=cueEnd+98;
            if(countAt+2>end || chars[countAt-1]!=12){return false;}
            var lastAscent=-1;
            for(var i=cueEnd+1;i<countAt-1;i+=4){
                var meters=value(chars,i,4);
                if(meters<lastAscent || (i==cueEnd+1 && meters!=0)){return false;}
                asc.add(meters);lastAscent=meters;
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
        for(var j=10;j<start;j++){p.add(chars[j]);}
        var decoded=[] as Array<Array<Number>>;
        var last=-1;var lastF=-1;var lastW=-1;
        for(var k=start;k<cueEnd;k+=5){
            var typ=chars[k];var d=value(chars,k+1,4);
            if((typ!=15 && typ!=32)||d<last||d>=route.distance||
                (typ==15 && d==lastF)||(typ==32 && d==lastW)){return false;}
            if(typ==15){lastF=d;}else{lastW=d;}
            decoded.add([typ,d]);last=d;
        }
        fields=[chars[6],chars[7]];dark=chars[8]==13;profile=p;cues=decoded;ascent=asc;summits=tops;
        return true;
    }
    function ascentRemaining(d as Float, distance as Number) as Number? {
        if(ascent.size()!=24 || distance<=0){return null;}
        var position=Math.max(0.0,Math.min(23.0,23.0*d/distance));
        var index=Math.floor(position).toNumber();
        if(index>=23){return 0;}
        var completed=ascent[index]+(position-index)*(ascent[index+1]-ascent[index]);
        return Math.floor(ascent[23]-completed+0.5).toNumber();
    }
    function climbsRemaining(d as Float) as Number? {
        if(ascent.size()!=24){return null;}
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
