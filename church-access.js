function canEditShared(){return Boolean(bandSession?.capabilities?.editChurch&&bandSession.role==='leader')}
function requestSharedEditor(){if(canEditShared())return true;notice(bandSession?'Esta conta não é responsável pelo acervo da igreja.':'Entre como responsável para editar o acervo.');if(!bandSession)bandAccessForm('Entrar');return false}
