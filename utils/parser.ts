import { AppConfig } from '../types';

/**
 * A very simple parser for a flat YAML subset.
 * Supports string, number, and basic keys.
 */
export const parseConfig = (yamlString: string): AppConfig => {
  const config: any = {};
  
  const lines = yamlString.split('\n');
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    
    const colonIndex = trimmed.indexOf(':');
    if (colonIndex === -1) continue;
    
    const key = trimmed.substring(0, colonIndex).trim();
    let value: any = trimmed.substring(colonIndex + 1).trim();
    
    // Remove quotes if present
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.substring(1, value.length - 1);
    }
    
    // Parse numbers
    if (!isNaN(Number(value)) && value !== '') {
      value = Number(value);
    }
    
    config[key] = value;
  }
  
  return config as AppConfig;
};