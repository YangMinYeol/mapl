const EMAIL_PATTERN = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PASSWORD_PATTERN =
  /^(?=.*[a-zA-Z])(?=.*[!@#$%^*+=.-])(?=.*[0-9]).{8,15}$/;
const PASSWORD_MESSAGE =
  "영문, 숫자, 특수문자를 포함해 8~15자로 입력해 주세요.";

module.exports = { EMAIL_PATTERN, PASSWORD_PATTERN, PASSWORD_MESSAGE };
