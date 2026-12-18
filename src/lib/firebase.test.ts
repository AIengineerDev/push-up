import {beforeEach,describe,expect,it,vi} from 'vitest';
const f=vi.hoisted(()=>({auth:{currentUser:null as any},reload:vi.fn(),send:vi.fn(),reauth:vi.fn(),removeUser:vi.fn(),removeDoc:vi.fn(),write:vi.fn(),read:vi.fn()}));
vi.mock('firebase/storage',()=>({getStorage:vi.fn(),ref:vi.fn(),uploadBytesResumable:vi.fn(),deleteObject:vi.fn()}));
vi.mock('firebase/app',()=>({initializeApp:vi.fn()}));
vi.mock('firebase/auth',()=>({getAuth:()=>f.auth,createUserWithEmailAndPassword:vi.fn(),signInWithEmailAndPassword:vi.fn(),signOut:vi.fn(),sendPasswordResetEmail:vi.fn(),onAuthStateChanged:vi.fn(),sendEmailVerification:f.send,reload:f.reload,deleteUser:f.removeUser,reauthenticateWithCredential:f.reauth,EmailAuthProvider:{credential:vi.fn(()=>({}))}}));
vi.mock('firebase/firestore',()=>({getDocs:async()=>({docs:[]}),collection:vi.fn(),getFirestore:vi.fn(),doc:vi.fn((...x)=>x),setDoc:f.write,getDoc:f.read,serverTimestamp:vi.fn(),deleteDoc:f.removeDoc}));
import {saveClip,readHistory,backupHistory,deleteAccount,refreshVerification,sendVerification} from './firebase';
beforeEach(()=>{vi.resetAllMocks();f.auth.currentUser={uid:'owner',email:'owner@example.invalid',emailVerified:false,getIdToken:vi.fn().mockResolvedValue('test')};});
describe('account lifecycle',()=>{
 it('rejects backup until the refreshed account is verified',async()=>{await expect(backupHistory([])).rejects.toThrow('Verify your email');expect(f.write).not.toHaveBeenCalled();});
 it('refreshes the token after verifying email',async()=>{f.reload.mockImplementation(async()=>{f.auth.currentUser.emailVerified=true});expect(await refreshVerification()).toBe(true);expect(f.auth.currentUser.getIdToken).toHaveBeenCalledWith(true);});
 it('sends verification to the current account',async()=>{await sendVerification();expect(f.send).toHaveBeenCalledWith(f.auth.currentUser);});
 it('does not delete history or account with an invalid password',async()=>{f.reauth.mockRejectedValue(new Error('invalid password'));await expect(deleteAccount('bad')).rejects.toThrow();expect(f.removeDoc).not.toHaveBeenCalled();expect(f.removeUser).not.toHaveBeenCalled();});
 it('keeps account available for retry when history deletion fails',async()=>{f.removeDoc.mockRejectedValue(new Error('offline'));await expect(deleteAccount('password')).rejects.toThrow('offline');expect(f.removeUser).not.toHaveBeenCalled();});
 it('reauthenticates then deletes history before deleting account',async()=>{await deleteAccount('password');expect(f.reauth.mock.invocationCallOrder[0]).toBeLessThan(f.removeDoc.mock.invocationCallOrder[0]);expect(f.removeDoc.mock.invocationCallOrder[0]).toBeLessThan(f.removeUser.mock.invocationCallOrder[0]);});
});

it('restores custom-rate history without restoring spendable credits',async()=>{
 f.auth.currentUser.emailVerified=true;const session={id:'s',exercise:'squat',date:'2026-12-14T12:00:00Z',minutes:20,reps:10,mode:'camera'};
 f.read.mockResolvedValue({data:()=>({sessions:[session,{...session,id:'fraction',minutes:1.5},{...session,id:'invalid',minutes:31}]})});
 expect(await readHistory()).toEqual([session,{...session,id:'fraction',minutes:1.5}]);
});

it('isolates clips by verified owner and rejects oversized uploads',async()=>{
 const clip=new Blob(['test'],{type:'video/mp4'});
 await expect(saveClip('owner','hydrant',clip)).rejects.toThrow();
 f.auth.currentUser.emailVerified=true;
 await expect(saveClip('different','hydrant',clip)).rejects.toThrow();
 await expect(saveClip('owner','hydrant',new Blob([new Uint8Array(67108865)],{type:'video/webm'}))).rejects.toThrow();
 expect(f.write).not.toHaveBeenCalled();
 await saveClip('owner','hydrant',clip);
 expect(f.write.mock.calls[0][0].slice(1,4)).toEqual(['users','owner','trainingSets']);
 expect(f.write.mock.calls[1][1].status).toBe('ready');
 expect(f.write.mock.calls[0][1]).toMatchObject({consent:'training-v2',exercise:'hydrant',mime:'video/mp4'});
});
