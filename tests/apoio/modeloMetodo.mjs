// Modelo pequeno para os testes do método (usa a normalização de verdade).
import { normalizar as normalizarAbas } from '../../js/dados/normalizar.js';

export const normalizar = (abas, hoje) => normalizarAbas(abas, { modo: 'teste', hojeReal: hoje });
export const etapasComRoteiroPadrao = () => normalizar({}, '2026-12-01').config.roteiroResumativo;
