export const siteNavigationIcons={
 home:{label:'Casa',path:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z'},
 calendar:{label:'Calendário',path:'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'},
 search:{label:'Lupa',path:'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z'},
 headphones:{label:'Fones',path:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H3zM17 13h4v8h-4z'},
 account:{label:'Pessoa',path:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 22v-2a8 8 0 0 1 16 0v2'},
 heart:{label:'Coração',path:'M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 14.5 12 20 12 20Z'},
 page:{label:'Página',path:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6'},
 users:{label:'Equipe',path:'M15 20v-2c0-5-12-5-12 0v2M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm9-6a3 3 0 0 1 0 6m0 3c2 0 3 1 3 3v2'},
 print:{label:'Impressora',path:'M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7z'},
 settings:{label:'Ajustes',path:'M4 7h16m-12-3v6M4 12h16m-4-3v6M4 17h16m-10-3v6'},
 music:{label:'Nota musical',path:'M9 17V6l12-3v12M9 9l12-3M9 17c0 4-7 5-7 2s7-5 7-2zm12-2c0 4-7 5-7 2s7-5 7-2z'},
 folder:{label:'Pasta',path:'M3 6h7l2 2h9v11H3z'},
 microphone:{label:'Microfone',path:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8'},
 play:{label:'Reproduzir',path:'m8 4 13 8-13 8z'},
 book:{label:'Livro',path:'M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2zm0 0v15'},
 star:{label:'Estrela',path:'m12 3 2.7 5.6 6.2.9-4.5 4.4 1.1 6.2L12 17.2l-5.5 2.9 1.1-6.2L3 9.5l6.2-.9z'},
 bell:{label:'Sino',path:'M18 8a6 6 0 1 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8zm-8 12a2 2 0 0 0 4 0'},
 cross:{label:'Cruz',path:'M12 2v20M6 8h12'},
 list:{label:'Lista',path:'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1'},
 info:{label:'Informações',path:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM12 11v6m0-10h.01'}
};
export const siteNavigationLabelMax=32;

export const siteNavigationBuiltins=[
 {id:'inicio',label:'Início',icon:'home'},
 {id:'cultos',label:'Repertórios',icon:'calendar'},
 {id:'buscar',label:'Buscar',icon:'search'},
 {id:'estudio',label:'Multitracks',icon:'headphones'},
 {id:'conta',label:'Conta',icon:'account'},
 {id:'favoritos',label:'Favoritas',icon:'heart'},
 {id:'paginas',label:'Páginas',icon:'page'},
 {id:'equipe',label:'Equipe',icon:'users'},
 {id:'imprimir',label:'Imprimir cifras',icon:'print'},
 {id:'ajustes',label:'Preferências',icon:'settings'}
].map(item=>({...item,href:'#'+item.id}));

export const defaultSiteNavigation=siteNavigationBuiltins.slice(0,5);

export function siteNavigationOptions(pages){
 return [...siteNavigationBuiltins,...pages.filter(page=>page.published).map(page=>({
  id:'paginas/'+page.slug,href:'#paginas/'+page.slug,label:page.title,icon:'page'
 }))];
}
