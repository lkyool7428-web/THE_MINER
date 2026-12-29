import { RANKING } from '../config/balance';
import { parseNickname } from '../core/nickname';

interface NicknameFormOptions {
  readonly initial: string;
  /** 등록을 시도하고, 실패하면 보여줄 안내를, 성공하면 null을 돌려준다 */
  readonly onSubmit: (nickname: string) => Promise<string | null>;
}

/**
 * 닉네임 입력 창. 휴대폰 키보드를 쓰려면 HTML 입력 칸이 필요하다.
 * 모든 글자는 textContent로만 넣어 HTML로 해석되지 않게 한다.
 */
export function openNicknameForm({ initial, onSubmit }: NicknameFormOptions): void {
  const { min, max } = RANKING.nicknameLength;
  const dialog = document.createElement('dialog');
  dialog.className = 'nickname-dialog';
  const form = document.createElement('form');

  const label = document.createElement('label');
  label.textContent = `닉네임 (${min}~${max}자)`;
  const input = document.createElement('input');
  input.type = 'text';
  input.value = initial;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'done';
  label.append(input);

  const message = document.createElement('p');
  message.setAttribute('role', 'alert');

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'secondary';
  cancel.textContent = '취소';
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = '등록';
  const buttons = document.createElement('div');
  buttons.append(cancel, submit);

  form.append(label, message, buttons);
  dialog.append(form);
  document.body.append(dialog);

  let busy = false;
  const setBusy = (value: boolean) => {
    busy = value;
    input.disabled = value;
    cancel.disabled = value;
    submit.disabled = value;
  };
  cancel.addEventListener('click', () => dialog.close());
  // 등록하는 동안 Esc로 닫히지 않게 한다
  dialog.addEventListener('cancel', (event) => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener('close', () => dialog.remove());

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    const nickname = parseNickname(input.value);
    if (!nickname) {
      message.textContent = `닉네임은 ${min}~${max}자로 입력해 주세요. 보이지 않는 특수 문자는 쓸 수 없어요.`;
      return;
    }
    setBusy(true);
    message.textContent = '등록하는 중…';
    void onSubmit(nickname).then((error) => {
      setBusy(false);
      if (error === null) {
        dialog.close();
        return;
      }
      message.textContent = error;
      submit.textContent = '다시 시도';
    });
  });

  dialog.showModal();
}
