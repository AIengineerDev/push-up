import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {appId:'app.repsbeforeapps',appName:'Reps Before Apps',webDir:'dist',plugins:{SocialLogin:{providers:{google:true,apple:true,facebook:false,twitter:false}}},ios:{contentInset:'never'},android:{backgroundColor:'#f8f7f3'}};
export default config;
