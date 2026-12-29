// Ligação com o Google. Estes valores não são segredos: o Client ID é
// público por natureza e a planilha só abre para quem tem acesso a ela.
export const GOOGLE = {
  // Google Cloud > Credenciais > ID do cliente OAuth (Aplicativo da Web)
  clientId: '942435104265-868tju9qfakp1fbhdb4j9ljd61beejvd.apps.googleusercontent.com',
  // Planilha "Código M - Dados" (Drive > Estudio-IA > 20-Medicina > Código M)
  planilhaId: '1GvvNTCEW-EBs0ViZJPJxZrvWPVik08xB4xARQN3JgAg',
  // Permissões pedidas no login: planilhas (obrigatória) e Drive (para criar
  // pastas e guardar arquivos no lugar certo). A do Drive é opcional: sem ela
  // o site funciona, mas guarda só links.
  escopoPlanilha: 'https://www.googleapis.com/auth/spreadsheets',
  escopoDrive: 'https://www.googleapis.com/auth/drive',
  // Pastas do Estúdio IA no Drive (Meu Drive > Estudio-IA > 20-Medicina).
  // IDs não são segredos: só abrem para quem tem acesso.
  pastas: {
    medicina: '1pO7v9XIET7K9eKSQQ-1pH3lDfYgJ0aXg', // 20-Medicina
    conhecimento: '1TvtWESRwK3WOz2CjzZYpp22pm5MFKDrF', // 20-Medicina/Conhecimento
    periodos: '1Q2FFI57HqJ6bAxGdg37c2TZvXOC1O5RZ', // 20-Medicina/Periodos
    provas: '1Sh4XNgQ0eecCALbmP7SkNgr44_l8aIvi', // Código M/[Provas do banco de questões]
    caixa: '17_NUvR4MrzjWHOpzvZNRY2hxBs7GfOgu', // 90-Entrada/Caixa
  },
};
// E-mail do login: identifica convidadas (leitura, colaboradora ou aluna)
GOOGLE.escopoEmail = 'https://www.googleapis.com/auth/userinfo.email';
GOOGLE.escopos = `${GOOGLE.escopoPlanilha} ${GOOGLE.escopoDrive} ${GOOGLE.escopoEmail}`;
// Aluna convidada (MVP): entra só com o e-mail. Não recebe a planilha nem o
// Drive da Catarina; tudo passa pelo portal (script na conta da Catarina).
GOOGLE.escoposAluna = GOOGLE.escopoEmail;
// Endereço do portal (o mesmo da caixa de envio, termina em /exec): script
// "Acesso Carol" na conta da Catarina (dona da planilha), implantado em 30/11.
// Não é segredo: o script confere o login e só deixa entrar quem está na aba
// Convites. Com ele aqui, a aluna entra pelo site normal, sem link especial.
GOOGLE.portalUrl = 'https://script.google.com/macros/s/AKfycbzRdBOxH2V48dxvxf08Tyn_CVy46X2U45gI-wwLe6_D-BV61XRAUOglhQKcchXWLuUeIQ/exec';
