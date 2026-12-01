// Wheel input sets a bounded logarithmic distance goal; only the animation loop moves the camera.
export const MIN_DISTANCE=18, MAX_DISTANCE=5400;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export function wheelGoal(distance:number,delta:number,mode:number,viewportHeight:number){
 const pixels=delta*(mode===1?16:mode===2?viewportHeight:1);
 return clamp(distance*Math.exp(clamp(pixels,-240,240)*.0015),MIN_DISTANCE,MAX_DISTANCE);
}
export function zoomStep(distance:number,goal:number,elapsedMs:number){
 const error=Math.log(goal/distance);
 if(Math.abs(error)<.00025)return goal;
 // Clamp long frames so the camera never jumps after a stalled/background frame.
 const dt=clamp(elapsedMs,0,33.34)/1000;
 const step=clamp(error*(1-Math.exp(-11*dt)),-1.7*dt,1.7*dt);
 return distance*Math.exp(step);
}
