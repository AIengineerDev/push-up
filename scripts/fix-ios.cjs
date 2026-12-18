const xcode=require('xcode'),fs=require('fs');const p=xcode.project('ios/App/App.xcodeproj/project.pbxproj');p.parseSync();
let policyRef;
for(const key in p.pbxFileReferenceSection()){const f=p.pbxFileReferenceSection()[key];if(typeof f!=='object')continue;const path=(f.path||'').replaceAll('"','');if(['App/ProtectionPlugin.swift','App/BootyPolicy.swift','App/BootyViewController.swift'].includes(path))f.path='"'+path.slice(4)+'"';if(path.endsWith('BootyPolicy.swift'))policyRef=key;delete f.explicitFileType;}
const targets=p.pbxNativeTargetSection();let monitor;
for(const key in targets)if(targets[key]?.name?.replaceAll('"','')==='BootyMonitor')monitor=key;
const file={uuid:p.generateUuid(),fileRef:policyRef,basename:'BootyPolicy.swift',group:'Sources',target:monitor};p.addToPbxBuildFileSection(file);p.addToPbxSourcesBuildPhase(file);
fs.writeFileSync('ios/App/App.xcodeproj/project.pbxproj',p.writeSync());
