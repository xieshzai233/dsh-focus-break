/* DSH lazy-CJS client entry. All writes use the existing authenticated DSH settings service. */
window.__ModuleLoader__.load({id:'dsh-focus-break',factory:require=>{
  const {createElement:h,useState,useEffect,useSyncExternalStore}=require('react');
  const NAMESPACE='dsh-focus-break';
  const DEFAULT_URL='https://www.douyin.com/';
  const sectionStyle={maxWidth:640,display:'grid',gap:10,padding:'16px 0'};
  const fieldStyle={padding:'10px 12px',color:'inherit',background:'transparent',border:'1px solid currentColor',borderRadius:8,boxSizing:'border-box',width:'100%'};
  const buttonStyle={padding:'8px 14px',border:'1px solid currentColor',borderRadius:8,background:'transparent',color:'inherit',font:'inherit'};
  const labelText = typeof navigator!=='undefined' && /^zh/i.test(navigator.language) ? {
    title:'休息网页',hint:'Agent 工作时打开此网页。留空会使用旧版自定义地址（如果有）或默认抖音。保存后，下次打开生效。',
    url:'网页地址',save:'保存网址',saving:'保存中…',saved:'已保存',reset:'清除覆盖',loading:'正在加载网址设置…',
    readonly:'当前会话不能修改此设置。',invalid:'请输入有效的 HTTP 或 HTTPS 网址，不要包含账号或密码。',
    failed:'没有保存。设置可能刚在别处改过，请重载后再试。',
  } : {
    title:'Break page',hint:'Opened while an agent works. Leave blank to use the legacy override, if present, or the default Douyin page. Applies next time a page opens.',
    url:'Website address',save:'Save URL',saving:'Saving…',saved:'Saved',reset:'Clear override',loading:'Loading URL setting…',
    readonly:'This session cannot change the setting.',invalid:'Enter a valid HTTP or HTTPS URL without embedded credentials.',
    failed:'Not saved. The setting may have changed elsewhere. Reload and try again.',
  };
  function parseUrl(s) {
    if(!/^https?:\/\//i.test(s) || s.length>2048 || /[\u0000-\u0020\u007f]/u.test(s)) throw Error('url');
    const u=new URL(s);
    if(!u.hostname || u.username || u.password || !['http:','https:'].includes(u.protocol)) throw Error('url');
    return u.href;
  }
  function Form({form}) {
    const L=labelText;
    const state=useSyncExternalStore(fn=>form.subscribe(fn),()=>form.getSnapshot());
    const value=state.value?.breakPageUrl ?? '';
    const [draft,setDraft]=useState(value), [dirty,setDirty]=useState(false);
    const [revision,setRevision]=useState(undefined);
    const [busy,setBusy]=useState(false), [status,setStatus]=useState(null);
    useEffect(()=>{if(!dirty)setDraft(value)},[dirty,value]);
    const writable=state.status==='ready' && state.writable && typeof state.revision==='number';
    async function save(text) {
      if(!writable || busy) return;
      const edit=text.trim();
      let op;
      try{op=edit ? {op:'set',path:['breakPageUrl'],value:parseUrl(edit)} : {op:'unset',path:['breakPageUrl']};}
      catch{setStatus(['alert',L.invalid]);return;}
      setBusy(true);setStatus(null);
      try{
        if(!await form.mutate([op],revision ?? state.revision)){setStatus(['alert',L.failed]);return;}
        setDraft(edit);setDirty(false);setRevision(undefined);setStatus(['status',L.saved]);
      }catch{setStatus(['alert',L.failed]);}finally{setBusy(false);}
    }
    return h('form',{style:sectionStyle,onSubmit:e=>{e.preventDefault();void save(draft);},'aria-label':L.title},
      h('h2',{style:{fontSize:'1.15rem',margin:0}},L.title),
      h('div',{id:'dsfb-url-hint',style:{fontSize:13,opacity:.78}},L.hint),
      h('label',{htmlFor:'dsfb-break-page-url'},L.url),
      h('input',{id:'dsfb-break-page-url',type:'text',inputMode:'url',autoComplete:'off',spellCheck:false,maxLength:2048,
        placeholder:DEFAULT_URL,style:fieldStyle,value:draft,disabled:!writable||busy,'aria-describedby':'dsfb-url-hint',
        onChange:e=>{if(!dirty)setRevision(state.revision);setDirty(true);setDraft(e.target.value);setStatus(null);}}),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},
        h('button',{type:'submit',style:buttonStyle,disabled:!writable||busy||!dirty},busy?L.saving:L.save),
        h('button',{type:'button',style:buttonStyle,disabled:!writable||busy||!value,onClick:()=>void save('')},L.reset)),
      state.status==='loading'?h('div',{role:'status'},L.loading):!writable?h('div',{role:'status'},L.readonly):null,
      status?h('div',{role:status[0]},status[1]):null,
    );
  }
  function apply(ctx) {
    const form=ctx.configForms.get(NAMESPACE);
    ctx.slots.inject('plugins.row.config',()=>ctx.slots.register({
      name:'plugins.row.config',key:'dsh-focus-break#dsh-focus-break',
    },({view})=>view==='summary'?labelText.hint:h(Form,{form})));
  }
  return {apply,inject:['slots','configForms']};
}});
