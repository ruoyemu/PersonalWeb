export interface AuthUser {
  id: string;
  username: string;
  nickname: string;
  role: 'admin' | 'user';
}

export const ADMIN_USER_ID = '__admin__';
export const ADMIN_ROLE_LABEL = '旅人';

export const USERNAME_REGEX = /^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/;
export const USERNAME_MAX_LENGTH = 20;
export const NICKNAME_MAX_LENGTH = 24;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 64;

export function validateUsername(username: string): string | null {
  if (!USERNAME_REGEX.test(username)) {
    return '用户名需为 2-20 位中英文、数字或下划线';
  }
  return null;
}

export function validateNickname(nickname: string): string | null {
  if (nickname.length > NICKNAME_MAX_LENGTH) {
    return `昵称最多 ${NICKNAME_MAX_LENGTH} 个字符`;
  }
  return null;
}

export function validatePassword(password: string, label = '密码'): string | null {
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    return `${label}长度需为 ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} 位`;
  }
  return null;
}

export function validatePasswordChange(oldPassword: string, newPassword: string): string | null {
  if (!oldPassword || !newPassword) {
    return '请填写原密码和新密码';
  }
  const lenError = validatePassword(newPassword, '新密码');
  if (lenError) return lenError;
  if (oldPassword === newPassword) {
    return '新密码不能与原密码相同';
  }
  return null;
}
