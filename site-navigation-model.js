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
