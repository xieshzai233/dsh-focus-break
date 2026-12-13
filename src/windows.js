import { execFile } from 'node:child_process';
import { win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./windows.ps1',import.meta.url));
export function windowsActions(config, { run=execFile, root=process.env.SystemRoot ?? 'C:\\Windows' }={}) {
  const executable=win32.join(root,'System32','WindowsPowerShell','v1.0','powershell.exe');
  function invoke(action, argument, signal) {
    return new Promise((resolve,reject)=>{
      run(executable,['-NoLogo','-NoProfile','-NonInteractive','-WindowStyle','Hidden',
        '-File',script,'-Action',action,'-Value',argument],
        {windowsHide:true,timeout:9000,maxBuffer:32768,signal},(error,stdout)=>{
          if(error) reject(new Error('Windows helper failed ('+(error.code ?? error.name)+').'));
          else resolve(stdout.trim());
        });
    });
  }
  return {
    openUrl: (url,signal)=>invoke('Open',url,signal),
    focus: async()=>{
      const result=await invoke('Focus',config.processNames.join('|'));
      if(result==='not-found') throw new Error('No matching desktop window; set processNames in config.json.');
      if(result==='flashed') console.info('[dsh-focus-break] Windows denied foreground activation; taskbar flashed.');
      else if(result!=='focused') throw new Error('Unexpected window activation result.');
    },
  };
}
