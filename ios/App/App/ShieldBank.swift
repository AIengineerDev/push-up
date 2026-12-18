import Foundation
import Security

// Only expiring credits, receipt and language cross the process boundary.
struct ShieldBank: Codable {
 struct Credit: Codable { let id:String; var seconds:Int; let expires:Double }
 var credits:[Credit]=[]
 var borrowedSeconds:Int?
 var receipt=""
 // The action extension must honor the exact offer the shield displayed.
 struct Offer: Codable {
  let seconds:Int
  let receipt:String
  let time:Double
 }
 static func show(_ bank:ShieldBank,seconds:Int)->Bool {
  guard let data=try? JSONEncoder().encode(Offer(seconds:seconds,receipt:bank.receipt,time:Date().timeIntervalSince1970)) else{return false}
  return store(data,service:"shield-offer")
 }
 static func requestWorkout() {
  _ = store(Data(String(Date().timeIntervalSince1970).utf8), service:"workout-request")
 }
 static func consumeWorkout()->Bool {
  guard let bytes=data(service:"workout-request"),let stamp=Double(String(decoding:bytes,as:UTF8.self)) else{return false}
  _ = store(Data("0".utf8), service:"workout-request")
  let age=Date().timeIntervalSince1970-stamp
  return age>=0 && age<300
 }
 static func offer()->Offer?{
  guard let data=data(service:"shield-offer") else{return nil}
  return try? JSONDecoder().decode(Offer.self,from:data)
 }
 var acknowledged=true
 var until:Double=0
 var language="en-US"
 var available:Int {
  let now=Date().timeIntervalSince1970
  guard until<=now else {return 0}
  return min(300,credits.filter{$0.expires>now}.reduce(0){$0+$1.seconds})
 }
 mutating func debit(_ seconds:Int) {
  var left=seconds
  for i in credits.indices where credits[i].expires>Date().timeIntervalSince1970 {
   let debit=min(left,credits[i].seconds)
   credits[i].seconds-=debit
   left-=debit
  }
 }
 private static var query:[String:Any] {
  [kSecClass as String:kSecClassGenericPassword,kSecAttrAccessGroup as String:"58B5D6P8LV.app.repsbeforeapps.bank",kSecAttrService as String:"shield-bank-v1",kSecAttrAccount as String:"device"]
 }
 static func read()->ShieldBank? {
  guard let bytes=data(service:"shield-bank-v1") else{return nil}
  return try? JSONDecoder().decode(ShieldBank.self,from:bytes)
 }
 private static func data(service:String)->Data? {
  var q=query
  q[kSecAttrService as String]=service
  q[kSecReturnData as String]=true
  var result:CFTypeRef?
  guard SecItemCopyMatching(q as CFDictionary,&result)==errSecSuccess,let bytes=result as? Data else{return nil}
  return bytes
 }
 @discardableResult func save()->Bool {
  guard let bytes=try? JSONEncoder().encode(self) else{return false}
  return Self.store(bytes,service:"shield-bank-v1")
 }
 private static func store(_ bytes:Data,service:String)->Bool {
  var key=Self.query
  key[kSecAttrService as String]=service
  let fields=[kSecValueData as String:bytes]
  let status=SecItemUpdate(key as CFDictionary,fields as CFDictionary)
  if status==errSecSuccess{return true}
  guard status==errSecItemNotFound else{return false}
  var q=key;q[kSecValueData as String]=bytes
  q[kSecAttrAccessible as String]=kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
  return SecItemAdd(q as CFDictionary,nil)==errSecSuccess
 }
}
