export function mediaPSFS(notas:readonly (number|null)[]):number|null {
 if(notas.length!==3||notas.some(n=>n===null||!Number.isInteger(n)||n<0||n>10))return null;
 return notas.reduce<number>((a,b)=>a+(b??0),0)/3;
}
export function velocidadeMarcha(distancia:number,segundos:number):number|null{
 return Number.isFinite(distancia)&&Number.isFinite(segundos)&&distancia>0&&segundos>0?distancia/segundos:null;
}
export function medidaValida(valor:string,limite:number,inteiro=false,positivo=false){
 const n=Number(valor);return valor.trim()!==""&&Number.isFinite(n)&&n>=0&&n<=limite&&(!inteiro||Number.isInteger(n))&&(!positivo||n>0);
}
