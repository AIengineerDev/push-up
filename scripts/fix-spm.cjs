// Capacitor writes the iOS 18 enum with Swift tools 5.9; the string API works there.
const fs=require('fs');const path='ios/App/CapApp-SPM/Package.swift';
if(fs.existsSync(path))fs.writeFileSync(path,fs.readFileSync(path,'utf8').replace('.iOS(.v18)','.iOS("18.0")'));
