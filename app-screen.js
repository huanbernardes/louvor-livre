function reactAppPage(page, selectedPlan){
 const host=node('div');main.replaceChildren(host);
 globalThis.LouvorSongUI.mountAppPage(host,createAppPageModel(page,selectedPlan));
}
function reactMedleyPage(program){
 if(!program){reactAppPage('cultos');return}
 const host=node('div');main.replaceChildren(host);
 globalThis.LouvorSongUI.mountMedleyEditor(host,createMedleyModel(program));
}
function legacyReactPage(draw){
 draw();
 const nodes=[...main.childNodes];
 const host=node('div','','legacyReactScreen');
 main.replaceChildren(host);
 globalThis.LouvorSongUI.mountLegacyPage(host,element=>{element.append(...nodes)});
}
