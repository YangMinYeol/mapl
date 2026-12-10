const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const resetEmailSubject = "[Mapl 마플] 비밀번호 재설정";

function renderResetEmail(link, resetLinkMinutes) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f3;font-family:Arial,'Malgun Gothic',sans-serif;color:#173836;">
        <tr><td align="center" style="padding:24px 12px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-radius:12px;">
            <tr><td style="padding:32px 28px;">
              <p style="margin:0 0 24px;font:bold italic 34px/1 Georgia,serif;letter-spacing:-1px;">Mapl</p>
              <h1 style="margin:0 0 20px;font-size:24px;line-height:1.4;">비밀번호 재설정 안내</h1>
              <p style="margin:0 0 8px;font-size:15px;line-height:1.7;">안녕하세요. 마플입니다.</p>
              <p style="margin:0;font-size:15px;line-height:1.7;">아래 버튼을 누르면 새 비밀번호를 설정할 수 있습니다.</p>
              <p style="margin:26px 0;text-align:center;">
                <a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 24px;border-radius:6px;background:#173836;color:#fff;text-decoration:none;font-size:15px;font-weight:bold;">새 비밀번호 설정</a>
              </p>
              <div style="padding:16px;background:#f1f5f3;border-radius:6px;font-size:13px;line-height:1.7;">
                <p style="margin:0 0 6px;">링크는 발급 후 <strong>${resetLinkMinutes}분 동안</strong> 유효하며 한 번만 사용할 수 있습니다.</p>
                <p style="margin:0;">직접 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다.</p>
              </div>
            </td></tr>
          </table>
        </td></tr>
      </table>`;
}

module.exports = { resetEmailSubject, renderResetEmail };
