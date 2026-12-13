/** Observe lifecycle edges only. No Agent control, decisions or tool execution. */
export function createFocusController({
  config, openUrl, focus, log = () => {},
  schedule = setTimeout, unschedule = clearTimeout,
}) {
  const active = new Set();
  const pending = new Map();
  let count = 0, opened = false, attention = false, closed = false;
  let startTimer = null, approvalTimer = null, openAbort = null;

  const stopStart = () => { if(startTimer!==null) unschedule(startTimer); startTimer=null; };
  const stopApproval = () => { if(approvalTimer!==null) unschedule(approvalTimer); approvalTimer=null; };
  const stopOpening = () => { openAbort?.abort(); };
  function safe(action, description, signal) {
    return Promise.resolve().then(() => {
      if (!closed && !signal?.aborted) return action();
    }).catch(e=>{ if (!closed && !signal?.aborted) log(description,e); });
  }
  function maybeOpen() {
    if (closed || opened || attention || !active.size || count || startTimer!==null) return;
    startTimer=schedule(()=>{
      startTimer=null;
      if(closed || !active.size || count || opened || attention) return;
      opened=true;
      const ctrl=new AbortController();
      openAbort=ctrl;
      void safe(()=>openUrl(config.url,ctrl.signal),'open browser',ctrl.signal)
        .finally(()=>{ if(openAbort===ctrl) openAbort=null; });
    },config.startDelayMs);
  }
  function clearSessionApprovals(id) {
    if(!pending.has(id)) return;
    count-=pending.get(id).size; pending.delete(id);
    if(!count) stopApproval();
  }
  function leave(id) {
    const wasActive=active.delete(id);
    clearSessionApprovals(id);
    if(active.size) { maybeOpen(); return; }
    stopStart();
    if(!wasActive && !opened && !attention) return;
    const returnToApp=wasActive && config.focusOnCompletion;
    stopOpening(); opened=false; attention=false;
    if(returnToApp) void safe(()=>focus('complete'),'focus after completion');
  }
  return {
    status(id,status) {
      if(closed || typeof id!=='string' || !id) return;
      if(status==='running') {
        if(!active.has(id)) active.add(id);
        maybeOpen();
      }
      if(status==='idle') leave(id);
    },
    disposed(id) { if(!closed && typeof id==='string') leave(id); },
    approvalAsked(id,requestId) {
      if(closed || typeof id!=='string' || !id || typeof requestId!=='string' || !requestId) return;
      if(!pending.has(id)) pending.set(id,new Set());
      const items=pending.get(id);
      if(items.has(requestId)) return;
      items.add(requestId);
      if(++count!==1) return;
      stopStart();
      approvalTimer=schedule(()=>{
        approvalTimer=null;
        if(!count || closed) return;
        attention=true;
        stopOpening();
        void safe(()=>focus('approval'),'focus for approval');
      },config.approvalDelayMs);
    },
    approvalDecided(id,requestId) {
      const items=pending.get(id);
      if(closed || !items?.delete(requestId)) return;
      if(!items.size) pending.delete(id);
      if(--count===0) { stopApproval(); maybeOpen(); }
    },
    close() {
      closed=true; stopStart(); stopApproval(); stopOpening(); active.clear(); pending.clear(); count=0;
    },
  };
}
