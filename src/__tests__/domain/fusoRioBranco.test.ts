/**
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Rio_Branco"}
 */
import { casosDeFuso } from '../utils/casosDeFuso';

// Bateria do fuso-da-loja (DEC-519).
casosDeFuso('America/Rio_Branco');
