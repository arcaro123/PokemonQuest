export const WIDTH=1024, HEIGHT=720, FPS=60;
export const legacy=(path:string)=>import.meta.env.BASE_URL+'legacy/'+path;
export const mobile=()=>matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;