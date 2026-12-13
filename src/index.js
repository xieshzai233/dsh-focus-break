import { loadConfig } from './config.js';
import { createFocusController } from './state.js';
import { windowsActions } from './windows.js';
import { normalizePageUrl } from './schema.js';
export { Config } from './schema.js';

export const name = 'dsh-focus-break';
export const inject = ['agents','sessions'];

export function connectEvents(ctx, options) {
  const controller=createFocusController(options);
  ctx.on('agent/status', e=>controller.status(e?.agent?.id, e?.status));
  ctx.on('agent/disposed', e=>controller.disposed(e?.agent?.id));
  ctx.on('session/event', (session,event)=>{
    if(event?.type==='approval/asked') controller.approvalAsked(session?.id,event.data?.id);
    else if(event?.type==='approval/decided') controller.approvalDecided(session?.id,event.data?.id);
  });
  ctx.effect(()=>()=>controller.close());
  return controller;
}

export function apply(ctx, settings) {
  const log=(action,error)=>console.warn('[dsh-focus-break] '+action+': '+(error?.message ?? error));
  if (process.platform!=='win32') {
    console.info('[dsh-focus-break] loaded; Windows actions disabled on '+process.platform);
    return;
  }
  try {
    const config=loadConfig();
    if(config.enabled) {
      const actions=windowsActions(config);
      connectEvents(ctx,{config,focus:actions.focus,log,openUrl:(fallback,signal)=>{
        const value=settings?.breakPageUrl?.get();
        return actions.openUrl(value === undefined ? fallback : normalizePageUrl(value),signal);
      }});
    }
  } catch (error) {
    console.warn('[dsh-focus-break] disabled: invalid or unavailable user config ('+(error?.code ?? 'validation')+').');
  }
}
