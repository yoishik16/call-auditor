import ort from 'onnxruntime-node';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeReader } from '../src/meaning.js';
const at = p => fileURLToPath(new URL(p, import.meta.url));
export const reader = async () => makeReader(ort, await ort.InferenceSession.create(at('../model/minilm-int8.onnx')), readFileSync(at('../model/vocab.txt'), 'utf8'));
