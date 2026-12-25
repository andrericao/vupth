/**
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Noronha"}
 */
import { casosDeFuso } from '../utils/casosDeFuso';

// Bateria do fuso-da-loja (DEC-519).
casosDeFuso('America/Noronha');
