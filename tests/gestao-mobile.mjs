import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const html = await readFile(new URL('../piloto/gestao/index.html', import.meta.url));
const mock = "\nconst fixture={summary:{low_stock:1,pending_orders:1,receivable_cents:12000},catalog_source_id:\"cat\",products:[{id:\"p1\",name:\"Batom de longa duração rosa intenso\",sku:\"12345\",quantity:2,threshold:2,stock_cost_cents:2500,price_cents:4990,tracked:true,owner_id:null,source_id:\"cat\",edition:\"The Look dezembro\",source_page:25}],customers:[{id:\"c1\",name:\"Cliente de Teste\",profile:{phone:\"47000000000\",city:\"Balneário Camboriú\"}}],sales:[{id:\"s1\",sold_on:\"2026-12-20\",customer_id:\"c1\",revenue_cents:4990,cost_cents:2500,fee_cents:200,paid_cents:3000,payment_method:\"card\"}],orders:[{id:\"o1\",customer_id:\"c1\",state:\"pending\",items:[{name:\"Batom\",quantity:1}]}],followups:[{id:\"f1\",customer_id:\"c1\",label:\"Contato em 2 dias\",due_on:\"2026-12-24\",done:false}]};\nconst report={summary:{gross_profit_cents:2490,sale_fee_cents:200,other_income_cents:0,expenses_cents:0,revenue_cents:4990,cash_in_cents:4790,cash_out_cents:2500},days:[{report_date:\"2026-12-20\",revenue_cents:4990}]};\nexport const createClient=()=>({auth:{getSession:async()=>({data:{session:{user:{id:\"test\"}}}})},rpc:async(name,args)=>{let data;if(name===\"ivi_business_action\")data=fixture;else if(name===\"ivi_business_report\")data=report;else if(name===\"ivi_business_order_quote\")data={discount_pct:30,value_cents:190000,gross_profit_cents:57000,investment_cents:133000,return_pct:42.86,next_min_cents:210000,next_discount_pct:35,remaining_cents:20000,next_gross_profit_cents:73500,investment_difference_cents:3500,gross_profit_difference_cents:16500,tiers:[{min_value_cents:55000,discount_pct:25}]};else if(name===\"ivi_business_account_statement\")data={entries:[{occurred_on:\"2026-12-20\",description:\"Venda com descrição extensa para teste\",category:\"Venda\",source:\"sale\",kind:\"income\",amount_cents:4990,balance_cents:4990}],count:1,page_size:25,current_cents:4990,opening_cents:0,income_cents:4990,expense_cents:0,closing_cents:4990};else if(name===\"ivi_business_purchase_action\")data=args.p_action===\"list\"?{purchases:[]}:{months:[],due:[],actual_balance_cents:null,through:\"2027-03-22\",today:\"2026-12-22\",pending_cents:0};else if(name===\"ivi_business_sale_action\")data={months:[],installments:[],net_cents:0};return {data,error:null}}});\n";
const server = createServer((req, res) => {
  if (req.url?.startsWith('/piloto/gestao/')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
  } else { res.writeHead(204); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  browser = await engine.launch({ headless: true });
  const page = await browser.newPage();
  await page.route('https://esm.sh/**', route => route.fulfill({
    contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: mock
  }));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const address = server.address();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:' + address.port + '/piloto/gestao/');
  await page.getByRole('heading', { name: 'Seu negócio em números', exact: true }).waitFor();
  const sections = {
    overview: 'Seu negócio em números', stock: 'Estoque e catálogo',
    sales: 'Vendas e pedidos', finance: 'Simulador de lucro',
    account: 'Conta corrente', cash: 'Compras e caixa',
    customers: 'Clientes', followups: 'Acompanhamentos'
  };
  let checks = 0;
  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const [tab, title] of Object.entries(sections)) {
      if (width <= 900) await page.locator('#mobile-section').selectOption(tab);
      else await page.locator('#nav button[data-tab="' + tab + '"]').click();
      await page.getByRole('heading', { name: title, exact: true }).waitFor();
      if (tab === 'finance') await page.locator('.profit-focus').waitFor();
      const layout = await page.evaluate(() => {
        const root = document.documentElement;
        const overflowing = [...document.querySelectorAll('main .hero, main .panel, main .metric, main .btn, main input, main select')]
          .filter(el => el.getClientRects().length && !el.closest('[hidden]') && !el.closest('.tablewrap'))
          .map(el => ({ text: el.textContent?.trim().slice(0, 45) || el.tagName, rect: el.getBoundingClientRect() }))
          .filter(item => item.rect.right > root.clientWidth + 1 || item.rect.left < -1)
          .map(item => item.text);
        const tableOverflow = [...document.querySelectorAll('.tablewrap')].filter(el => el.scrollWidth > el.clientWidth + 1).length;
        const outside = root.scrollWidth > root.clientWidth + 1 ? [...document.querySelectorAll('body *')]
          .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > root.clientWidth + 1; })
          .slice(0, 25).map(el => ({ tag: el.tagName, cls: el.className, id: el.id, right: Math.round(el.getBoundingClientRect().right), width: Math.round(el.getBoundingClientRect().width) })) : [];
        const textOverflow = root.scrollWidth > root.clientWidth + 1 ? [...document.querySelectorAll('body *')]
          .filter(el => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
          .slice(0, 30).map(el => ({ tag: el.tagName, cls: el.className, id: el.id, scroll: el.scrollWidth, client: el.clientWidth, left: Math.round(el.getBoundingClientRect().left) })) : [];
        const ranges = [];
        if (root.scrollWidth > root.clientWidth + 1) {
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (walker.nextNode() && ranges.length < 20) {
            const node = walker.currentNode;
            if (!node.textContent.trim()) continue;
            const range = document.createRange(); range.selectNodeContents(node);
            const rect = range.getBoundingClientRect();
            if (rect.right + window.scrollX > root.clientWidth + 1 && rect.width > 0) {
              ranges.push({ text: node.textContent.trim().slice(0, 45), parent: node.parentElement?.tagName, right: Math.round(rect.right + window.scrollX) });
            }
          }
        }
        return { width: root.clientWidth, scroll: root.scrollWidth, scrollX: window.scrollX, overflowing, tableOverflow, outside, textOverflow, ranges, bodySize: parseFloat(getComputedStyle(document.body).fontSize) };
      });
      assert.ok(layout.scroll <= layout.width + 1, width + ' ' + tab + ' overflow: ' + JSON.stringify(layout));
      assert.deepEqual(layout.overflowing, [], width + ' ' + tab + ' elementos fora da tela');
      if (width <= 900) assert.ok(layout.bodySize >= 16, width + ' ' + tab + ' texto pequeno');
      if (width <= 640) assert.equal(layout.tableOverflow, 0, width + ' ' + tab + ' tabela com corte');
      checks++;
    }
    if (width === 320 || width === 390) {
      await page.locator('#mobile-section').selectOption('overview');
      await page.locator('[data-action="sale"]').first().click();
      await page.locator('#dialog[open]').waitFor();
      const fits = await page.locator('#dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1);
      assert.ok(fits, width + ' diálogo com corte horizontal');
      await page.locator('#close').click();
    }
  }
  assert.deepEqual(errors, [], 'Erros de JavaScript');
  console.log('OK — ' + (process.env.BROWSER_ENGINE || 'chromium') + ': ' + checks + ' combinações de seção e largura, mais diálogos móveis.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
