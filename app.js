// 모든 페이지가 함께 쓰는 코드
// 아래 값들은 공개해도 되는 키입니다. 시크릿 키는 절대 여기에 넣지 마세요.
const SUPABASE_URL = 'https://ggtlpcqsqptfajanrxue.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Z6u2WDvB3yYxc6oLzM3kCw_sACMLapy';
const TOSS_CLIENT_KEY = 'test_ck_c19HND2KWhcs7oPHzOA8AcLC4EnagYlMPV'; // 토스 클라이언트 키 (테스트)

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = (id) => document.getElementById(id);
const won = (n) => n.toLocaleString('ko-KR') + '원';

// 태그 만들기. 글자는 textContent로만 넣어서 안전함
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function getUser() {
  const { data } = await db.auth.getSession();
  return data.session?.user ?? null;
}
const isAdmin = (user) => user?.app_metadata?.role === 'admin';

// 상단 메뉴
async function drawMenu() {
  const user = await getUser();
  const link = (href, text) => {
    const a = el('a', { href, textContent: text });
    if (location.pathname.endsWith('/' + href)) a.setAttribute('aria-current', 'page');
    return a;
  };
  const nav = el('nav', {}, link('index.html', '상품'));
  if (user) nav.append(link('orders.html', '내 결제'));
  if (isAdmin(user)) nav.append(link('admin.html', '관리자'));
  if (user) {
    const out = el('button', { type: 'button', className: 'logout', textContent: '로그아웃' });
    out.onclick = async () => {
      await db.auth.signOut({ scope: 'local' });
      location.href = 'index.html';
    };
    nav.append(out);
  } else {
    const login = link('login.html', '로그인');
    login.className = 'login';
    nav.append(login);
  }
  $('header').append(el('div', { className: 'bar' },
    el('a', { href: 'index.html', className: 'logo', textContent: '굿즈샵' }), nav));
}
drawMenu();

// 결제 내역 불러오기 (한 번에 1000건씩 끝까지). userId가 없으면 볼 수 있는 내역 전부
async function loadPayments(userId) {
  const all = [];
  while (true) {
    let query = db.from('payments').select('*')
      .order('created_at', { ascending: false }).order('order_id')
      .range(all.length, all.length + 999);
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

// 결제 내역 표 그리기 (폰에서는 CSS가 카드 모양으로 바꿈)
async function showPayments(userId, showEmail) {
  try {
    const rows = await loadPayments(userId);
    if (!rows.length) {
      $('message').textContent = '결제 내역이 없습니다.';
      return;
    }
    const status = { paid: '결제 완료', pending: '확인 중', failed: '실패' };
    const columns = [
      ['날짜', (p) => new Date(p.created_at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })],
      ...(showEmail ? [['구매자', (p) => p.user_email]] : []),
      ['상품', (p) => p.product_name],
      ['금액', (p) => won(p.amount)],
      ['상태', (p) => status[p.status]],
    ];
    const head = el('thead', {}, el('tr', {}, ...columns.map(([name]) => el('th', { textContent: name }))));
    const body = el('tbody', {}, ...rows.map((p) =>
      el('tr', { className: p.status }, ...columns.map(([name, value]) => {
        const td = el('td', {}, el('span', { textContent: value(p) }));
        td.dataset.label = name;
        return td;
      }))));
    $('message').textContent = `총 ${rows.length}건`;
    $('list').append(el('table', {}, head, body));
  } catch {
    $('message').textContent = '내역을 불러오지 못했습니다. 새로고침해 주세요.';
  }
}
