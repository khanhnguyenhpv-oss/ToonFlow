export function cameraPrompt(value: {azimuth:number;elevation:number;distance:number}){
 const views=["front","front-right quarter","right side","back-right quarter","back","back-left quarter","left side","front-left quarter"];
 const index=Math.round(((value.azimuth%360)+360)%360/45)%8;
 return ["<sks>",views[index],"view",value.elevation>40?"high-angle shot":value.elevation>12?"elevated shot":value.elevation<-10?"low-angle shot":"eye-level shot",value.distance<=3.5?"close-up":value.distance>=7?"wide shot":"medium shot"].join(" ");
}
