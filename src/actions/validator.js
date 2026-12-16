/**
 * Voice Browser - Action Whitelist Validator
 * Menjamin bahwa hanya aksi yang terdaftar di Whitelist yang dapat dieksekusi.
 * Mencegah arbitrary code execution / code injection dari AI.
 */

export const ALLOWED_ACTIONS = new Set([
  'open_website',
  'open_new_tab',
  'open_new_window',
  'close_tab',
  'switch_tab',
  'reload_page',
  'navigate',
  'search',
  'execute_custom_command'
]);

export class ActionValidator {
  /**
   * Memvalidasi satu objek aksi
   * @param {Object} action 
   * @returns {boolean}
   */
  validateSingle(action) {
    if (!action || typeof action !== 'object') return false;
    if (!ALLOWED_ACTIONS.has(action.action)) {
      console.warn(`[Validator Rejected] Action '${action.action}' tidak terdaftar dalam Whitelist.`);
      return false;
    }

    // Validasi parameter khusus per tipe aksi
    switch (action.action) {
      case 'open_website':
        return typeof action.target === 'string' && action.target.trim().length > 0;
      case 'search':
        return typeof action.query === 'string' && action.query.trim().length > 0;
      case 'execute_custom_command':
        return typeof action.commandName === 'string' && action.commandName.trim().length > 0;
      default:
        return true;
    }
  }

  /**
   * Memvalidasi daftar aksi (multiple actions)
   * @param {Array} actions 
   * @returns {Array} Daftar aksi yang sah dan aman
   */
  validateAll(actions) {
    if (!Array.isArray(actions)) return [];
    return actions.filter(act => this.validateSingle(act));
  }
}

export const validator = new ActionValidator();
