const xcode=require('xcode');
const fs=require('fs');
const p=xcode.project('ios/App/App.xcodeproj/project.pbxproj');p.parseSync();
const main=p.getFirstTarget().uuid;
const group=p.findPBXGroupKey({path:'App'});
for(const name of ['ProtectionPlugin.swift','BootyPolicy.swift','BootyViewController.swift'])p.addSourceFile('App/'+name,{target:main},group);
for(const [name,file] of [['BootyMonitor','Monitor.swift'],['BootyShield','ShieldConfiguration.swift']]){
 const target=p.addTarget(name,'app_extension',name,'app.repsbeforeapps.'+(name==='BootyMonitor'?'monitor':'shield'));
 p.addBuildPhase([], 'PBXSourcesBuildPhase','Sources',target.uuid);
 p.addBuildPhase([], 'PBXResourcesBuildPhase','Resources',target.uuid);
 p.addBuildPhase([], 'PBXFrameworksBuildPhase','Frameworks',target.uuid);
 p.addSourceFile(name+'/'+file,{target:target.uuid});
 if(name==='BootyMonitor')p.addSourceFile('App/BootyPolicy.swift',{target:target.uuid});
 const configs=p.pbxXCBuildConfigurationSection();for(const key in configs){const c=configs[key];if(c?.buildSettings?.PRODUCT_NAME===`"${name}"`||c?.buildSettings?.PRODUCT_NAME===name){Object.assign(c.buildSettings,{INFOPLIST_FILE:`${name}/Info.plist`,CODE_SIGN_ENTITLEMENTS:`${name}/${name}.entitlements`,IPHONEOS_DEPLOYMENT_TARGET:'18.0',SWIFT_VERSION:'5.0',TARGETED_DEVICE_FAMILY:'"1,2"',GENERATE_INFOPLIST_FILE:'NO',SKIP_INSTALL:'YES',CODE_SIGN_STYLE:'Automatic'});}}
}
for(const key in p.pbxXCBuildConfigurationSection()){const c=p.pbxXCBuildConfigurationSection()[key];if(c?.buildSettings){c.buildSettings.IPHONEOS_DEPLOYMENT_TARGET='18.0';if(c.buildSettings.INFOPLIST_FILE==='App/Info.plist')c.buildSettings.CODE_SIGN_ENTITLEMENTS='App/App.entitlements';}}
// Group-relative source references must not contain the group's path twice.
for(const key in p.pbxFileReferenceSection()){const f=p.pbxFileReferenceSection()[key];if(f?.path?.startsWith('App/')&&f.path.endsWith('.swift'))f.path=f.path.slice(4);}
fs.writeFileSync('ios/App/App.xcodeproj/project.pbxproj',p.writeSync());
