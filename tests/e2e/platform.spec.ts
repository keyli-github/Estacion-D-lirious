import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const screenshots='docs/capturas';
const openAdmin=async (page:Page)=>{
  await page.goto('/admin');
  await page.getByRole('button',{name:'Entrar en modo demostración'}).click();
  await expect(page).toHaveURL(/admin\/dashboard/);
};
const navigate=async (page:Page,name:string)=>{
  const toggle=page.getByRole('button',{name:'Abrir menú'});
  if(await toggle.isVisible())await toggle.click();
  await page.getByRole('navigation',{name:'Módulos de administración'}).getByRole('link',{name,exact:true}).click();
};
async function fits(page:Page) {
  const width=page.viewportSize()?.width;
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
}
test.beforeAll(async()=>{await mkdir(screenshots,{recursive:true});});
test('landing, carrusel, navegación, enlaces y diseño adaptable',async({page,isMobile})=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:/Hola, viajero/})).toBeVisible();
  await expect(page.locator('.site-header .brand span')).toHaveText('Estación D’delirious');
  await expect(page.locator('.footer-brand span')).toHaveText('Estación D’delirious');
  await expect(page).toHaveTitle(/Estación D’delirious/);
  if(isMobile)await expect(page.locator('.hero-inner')).toHaveCSS('text-align','center');
  await expect(page.getByRole('heading',{name:'Elige tu destino'})).toBeAttached();
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('img').evaluateAll(async images=>{
    for(const image of images) (image as HTMLImageElement).loading='eager';
    await Promise.all(images.map(image=>(image as HTMLImageElement).decode()));
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.screenshot({path:screenshots+'/landing-'+(isMobile?'movil':'escritorio')+'.png',fullPage:true,animations:'disabled',style:'nextjs-portal{display:none}'});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await fits(page);
  const ticket=page.getByRole('group',{name:'Boleto de viaje'});
  await ticket.scrollIntoViewIfNeeded();
  const engine=ticket.locator('.ticket-train-engine');
  await expect(engine).toHaveCSS('animation-play-state','running');
  await ticket.getByRole('button',{name:'Pausar animación del tren'}).click();
  await expect(engine).toHaveCSS('animation-play-state','paused');
  await ticket.getByRole('button',{name:'Reproducir animación del tren'}).click();
  await expect(engine).toHaveCSS('animation-play-state','running');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(engine).toHaveCSS('animation-name','none');
  await expect(ticket.getByRole('button',{name:'Pausar animación del tren'})).toBeHidden();
  await page.emulateMedia({reducedMotion:'no-preference'});
  const first=page.getByRole('link',{name:'Consultar por Kioto en flor'});
  const href=await first.getAttribute('href');
  expect(href).toContain('https://wa.me/');
  expect(new URL(href!).searchParams.get('text')).toMatch(/Kioto en flor/);
  expect(new URL(href!).searchParams.get('text')).toContain('Estación D’delirious');
  await page.getByRole('link',{name:'Elegir mi ramo'}).click();
  await expect(page).toHaveURL(/#ramos$/);
  const carousel=page.getByRole('region',{name:'Carrusel de ramos'});
  const track=carousel.locator('.product-track');
  const edges=await track.evaluate(node=>{
    const bounds=node.getBoundingClientRect();
    return [Math.round(bounds.left),Math.round(bounds.right),document.documentElement.clientWidth];
  });
  expect(edges).toEqual([0,edges[2],edges[2]]);
  const card=await track.locator('.product').first().boundingBox();
  expect(card?.width).toBeLessThanOrEqual(isMobile?270:285);
  expect(card?.height).toBeLessThan(360);
  const shipping=page.locator('#envios');
  await expect(shipping).not.toHaveCSS('border-top-left-radius','0px');
  const footer=page.locator('.footer-reveal');
  if(isMobile)await expect(footer).not.toHaveCSS('border-top-left-radius','0px');
  else await expect(footer).toHaveCSS('border-top-left-radius','0px');
  await expect(carousel.getByRole('button',{name:/Pausar|Reproducir/})).toHaveCount(0);
  await expect(track).toHaveAttribute('data-looping','true');
  if(!isMobile)await track.hover();
  const initial=await track.evaluate(node=>node.scrollLeft);
  await expect.poll(()=>track.evaluate(node=>node.scrollLeft)).toBeGreaterThan(initial+8);
  await track.evaluate(node=>{
    const first=node.querySelector('.product')!.getBoundingClientRect();
    const copy=node.querySelector('[data-copy]')!.getBoundingClientRect();
    node.scrollLeft=copy.left-first.left-10;
  });
  await expect.poll(()=>track.evaluate(node=>node.scrollLeft)).toBeLessThan(80);
  await track.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.carousel-dots button[aria-current]')).toHaveAttribute('aria-label','Ir a la posición 1');
  await page.getByRole('button',{name:'Siguientes ramos'}).click();
  await expect(page.locator('.carousel-dots button[aria-current]')).toHaveAttribute('aria-label','Ir a la posición 2');
  await track.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.carousel-dots button[aria-current]')).toHaveAttribute('aria-label','Ir a la posición 1');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(track).toHaveAttribute('data-looping','false');
  await page.emulateMedia({reducedMotion:'no-preference'});
  if(isMobile) {
    await page.getByRole('button',{name:'Abrir menú'}).click();
    await expect(page.getByRole('navigation',{name:'Navegación principal'})).toBeVisible();
  }
  await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Envíos'}).click();
  await expect(page).toHaveURL(/#envios$/);
  if(isMobile){
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await expect(footer).toHaveAttribute('data-visible','false');
    await expect(footer).toHaveCSS('opacity','0');
    expect(await footer.evaluate(node=>new DOMMatrixReadOnly(getComputedStyle(node).transform).m42)).toBeGreaterThan(30);
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await expect(footer).toHaveAttribute('data-visible','true');
    await expect(footer).toHaveCSS('opacity','1');
    await expect.poll(()=>footer.evaluate(node=>new DOMMatrixReadOnly(getComputedStyle(node).transform).m42)).toBe(0);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await expect(footer).toHaveCSS('opacity','0');
  }
});
test('protección y dashboard, filtros, periodo vacío y capturas',async({page,request,isMobile})=>{
  await page.goto('/admin/movimientos');
  await expect(page).toHaveURL(/\/admin$/);
  expect((await request.get('http://localhost:4000/admin/transactions')).status()).toBe(401);
  await openAdmin(page);
  await expect(page.getByRole('heading',{name:'Últimos movimientos'})).toBeVisible();
  await fits(page);
  await expect(page.locator('.admin-main > header')).toHaveCount(0);
  const menuButton=page.getByRole('button',{name:'Abrir menú'});
  const adminNavigation=page.getByRole('navigation',{name:'Módulos de administración'});
  if(isMobile){
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    await expect(menuButton).toBeInViewport();
    await menuButton.click();
    await expect(adminNavigation.getByRole('link',{name:'Dashboard'})).toHaveAttribute('aria-current','page');
    await page.getByRole('button',{name:'Cerrar menú',exact:true}).click();
    await expect(adminNavigation).toBeHidden();
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  }else{
    await expect(menuButton).toBeHidden();
    await expect(adminNavigation).toBeVisible();
  }
  await page.screenshot({path:screenshots+'/dashboard-'+(isMobile?'movil':'escritorio')+'.png',fullPage:true,animations:'disabled'});
  await page.getByRole('button',{name:'Hoy',exact:true}).click();
  await expect(page.getByText('Venta de Kioto en flor')).toBeVisible();
  await page.getByRole('button',{name:'Rango personalizado'}).click();
  await page.getByLabel('Fecha inicial').fill('2020-01-01');
  await page.getByLabel('Fecha final').fill('2020-01-02');
  await expect(page.getByText('No hay movimientos en el periodo seleccionado.')).toBeVisible();
  await page.getByRole('button',{name:'Periodo siguiente'}).click();
  await expect(page.getByLabel('Fecha inicial')).toHaveValue('2020-01-03');
});
test('CRUD financiero, comprobante, exportaciones y reflejo en el dashboard',async({page,isMobile,context})=>{
  await openAdmin(page);
  await navigate(page,'Ingresos y gastos');
  await expect(page.getByRole('heading',{name:'Movimientos',exact:true})).toBeVisible();
  await expect(page.getByText('Venta de Kioto en flor')).toBeVisible();
  await fits(page);
  await page.screenshot({path:screenshots+'/movimientos-'+(isMobile?'movil':'escritorio')+'.png',fullPage:true,animations:'disabled'});
  const description='Adelanto de prueba '+(isMobile?'móvil':'escritorio');
  await page.getByRole('button',{name:'Nuevo ingreso'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Categoría').selectOption({label:'Adelantos'});
  await dialog.getByLabel('Monto recibido (S/)').fill('50.25');
  await dialog.getByLabel('Método de pago').selectOption({label:'Yape'});
  await dialog.getByLabel('Descripción').fill(description);
  await dialog.locator('input[type=file]').setInputFiles('apps/web/public/images/logo.webp');
  await dialog.getByRole('button',{name:'Guardar movimiento'}).click();
  await expect(page.getByText('Movimiento registrado.')).toBeVisible();
  await page.getByRole('textbox',{name:'Buscar por descripción'}).fill(description);
  const row=page.getByRole('row').filter({hasText:description});
  await expect(row).toHaveCount(1);
  const attachment=await row.getByRole('link',{name:/Ver comprobante/}).getAttribute('href');
  expect((await context.request.get(attachment!)).headers()['content-type']).toContain('image/webp');
  await row.getByRole('button',{name:/Editar/}).click();
  await dialog.getByLabel('Monto recibido (S/)').fill('51');
  await dialog.getByRole('button',{name:'Guardar movimiento'}).click();
  await expect(page.getByText('Movimiento actualizado.')).toBeVisible();
  for(const label of ['Excel','PDF']) {
    const waiting=page.waitForEvent('download');
    await page.getByRole('button',{name:label,exact:true}).click();
    expect((await waiting).suggestedFilename()).toMatch(/movimientos\.(pdf|xlsx)/);
  }
  await navigate(page,'Dashboard');
  await page.getByRole('button',{name:'Hoy',exact:true}).click();
  await expect(page.getByText(description)).toBeVisible();
  await navigate(page,'Ingresos y gastos');
  await page.getByRole('textbox',{name:'Buscar por descripción'}).fill(description);
  await row.getByRole('button',{name:/Eliminar/}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Eliminar',exact:true}).click();
  await expect(page.getByText('No se encontraron movimientos.')).toBeVisible();
});
test('formularios diferenciados, venta del catálogo y gasto',async({page})=>{
  await openAdmin(page);
  await navigate(page,'Ingresos y gastos');
  const dialog=page.getByRole('dialog');
  await page.getByRole('button',{name:'Nuevo ingreso'}).click();
  await expect(dialog.getByLabel('Hora (Lima)')).toHaveCount(0);
  await expect(dialog.getByLabel('Monto recibido (S/)')).toHaveCount(0);
  await dialog.getByLabel('Ramo vendido').selectOption({label:'Kioto en flor'});
  await dialog.getByLabel('Cantidad vendida').fill('3');
  await expect(dialog.getByLabel('Total de la venta')).toContainText(/255[.,]00/);
  await dialog.getByLabel('Ingresar el importe manualmente').check();
  await expect(dialog.getByLabel('Monto recibido (S/)')).toHaveValue('255');
  await dialog.getByLabel('Monto recibido (S/)').fill('240');
  await dialog.getByLabel('Ingresar el importe manualmente').uncheck();
  await expect(dialog.getByLabel('Total de la venta')).toContainText(/255[.,]00/);
  await dialog.getByLabel('Descripción (opcional)').fill('Venta calculada de prueba');
  await dialog.getByLabel('Método de pago').selectOption({label:'Yape'});
  await dialog.getByRole('button',{name:'Guardar movimiento'}).click();
  const sale=page.getByRole('row').filter({hasText:'Venta calculada de prueba'});
  await expect(sale).toContainText(/255[.,]00/);
  await sale.getByRole('button',{name:/Editar/}).click();
  await dialog.getByLabel('Cantidad vendida').fill('2');
  await expect(dialog.getByLabel('Total de la venta')).toContainText(/170[.,]00/);
  await dialog.getByRole('button',{name:'Guardar movimiento'}).click();
  await expect(sale).toContainText(/170[.,]00/);

  await page.getByRole('button',{name:'Nuevo gasto'}).click();
  await expect(dialog.locator('input[type="time"],input[type="file"]')).toHaveCount(0);
  for(const field of ['Ramo vendido','Cantidad vendida','Método de pago','Comprobante (opcional)']) {
    await expect(dialog.getByLabel(field)).toHaveCount(0);
  }
  await dialog.getByLabel('Categoría').selectOption({label:'Cintas de satén'});
  await dialog.getByLabel('Monto del gasto (S/)').fill('15.5');
  await dialog.getByLabel('Descripción').fill('Compra de prueba');
  await dialog.getByRole('button',{name:'Guardar movimiento'}).click();
  const expense=page.getByRole('row').filter({hasText:'Compra de prueba'});
  await expect(expense).toContainText(/15[.,]50/);
  for(const row of [expense,sale]) {
    await row.getByRole('button',{name:/Eliminar/}).click();
    await dialog.getByRole('button',{name:'Eliminar',exact:true}).click();
    await expect(row).toHaveCount(0);
  }
});
test('catálogo, stock, orden, publicación y datos de contacto sin recargar',async({page,isMobile,context})=>{
  await openAdmin(page);
  await navigate(page,'Ramos del carrusel');
  await expect(page.getByText('Kioto en flor',{exact:true})).toBeVisible();
  await page.screenshot({path:screenshots+'/ramos-'+(isMobile?'movil':'escritorio')+'.png',fullPage:true,animations:'disabled'});
  const landing=await context.newPage();
  await landing.goto('/');
  await expect(landing.getByRole('link',{name:'Consultar por Kioto en flor'})).toBeAttached();
  const publicDocument=await landing.evaluate(()=>performance.timeOrigin);
  const adminDocument=await page.evaluate(()=>performance.timeOrigin);
  await page.getByRole('table').evaluate(table=>table.setAttribute('data-test-original','true'));
  const name='Ramo de prueba '+(isMobile?'móvil':'escritorio');
  await page.getByRole('button',{name:'Nuevo ramo'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Nombre del ramo').fill(name);
  await dialog.getByLabel('Precio (S/)').fill('70');
  await dialog.getByLabel('Stock (unidades)').fill('6');
  await dialog.locator('input[type=file]').setInputFiles('supabase/seed-assets/kioto.webp');
  await expect(dialog.getByAltText('Vista previa del ramo')).toBeVisible();
  await dialog.getByRole('button',{name:'Guardar ramo'}).click();
  await expect(page.getByText('Ramo creado.')).toBeVisible();
  await expect(page.getByRole('table')).toHaveAttribute('data-test-original','true');
  const publicProduct=landing.getByRole('link',{name:'Consultar por '+name});
  await expect(publicProduct.getByText('6 disponibles')).toBeAttached();
  await page.getByRole('button',{name:'Editar '+name}).click();
  await dialog.getByLabel('Stock (unidades)').fill('0');
  await dialog.getByRole('button',{name:'Guardar ramo'}).click();
  await expect(publicProduct.getByText('Agotado')).toBeAttached();
  await page.getByRole('button',{name:'Subir '+name}).click();
  await expect(page.getByText('Orden del carrusel actualizado.')).toBeVisible();
  const write='**/service/products/*';
  let finishWrite:()=>void=()=>{};
  const writeGate=new Promise<void>(resolve=>{finishWrite=resolve;});
  await page.route(write,async route=>{
    if(route.request().method()!=='PUT'){await route.fallback();return;}
    await writeGate;
    await route.fulfill({status:503,json:{message:'No se pudo guardar el cambio de prueba.'}});
  });
  try {
    await page.getByRole('button',{name:'Ocultar '+name}).click();
    await expect(page.getByRole('row').filter({hasText:name}).getByText('Oculto')).toBeVisible();
    await expect(publicProduct).toBeAttached();
  } finally { finishWrite(); }
  await expect(page.getByText('No se pudo guardar el cambio de prueba.')).toBeVisible();
  await expect(page.getByRole('row').filter({hasText:name}).getByText('Publicado')).toBeVisible();
  await page.unroute(write);
  await page.getByRole('button',{name:'Ocultar '+name}).click();
  await expect(page.getByText('Ramo retirado de la landing.')).toBeVisible();
  await expect(publicProduct).toHaveCount(0);
  expect(await page.evaluate(()=>performance.timeOrigin)).toBe(adminDocument);
  await page.getByRole('button',{name:'Eliminar '+name}).click();
  await dialog.getByRole('button',{name:'Eliminar',exact:true}).click();
  await expect(page.getByText('Ramo eliminado.')).toBeVisible();
  await navigate(page,'Contacto y redes');
  await expect(page.getByRole('heading',{name:'Contacto y redes'})).toBeVisible();
  const message='Hola, quiero consultar por el próximo destino desde '+(isMobile?'mi móvil':'mi computadora')+'.';
  const instagram='https://www.instagram.com/estacion';
  const tiktok='https://www.tiktok.com/@estacion';
  await expect(page.getByLabel('Facebook')).toHaveCount(0);
  await page.getByLabel('Instagram').fill(instagram);
  await page.getByLabel('TikTok').fill(tiktok);
  await page.getByLabel('Mensaje predeterminado de WhatsApp').fill(message);
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByText('Información comercial actualizada.')).toBeVisible();
  await expect.poll(async()=>{
    const href=await landing.getByRole('link',{name:'Consultar por WhatsApp',exact:true}).getAttribute('href');
    return href?new URL(href).searchParams.get('text'):null;
  }).toBe(message);
  const footer=landing.getByRole('contentinfo');
  await expect(footer.getByRole('link',{name:'Instagram'})).toHaveAttribute('href',instagram);
  await expect(footer.getByRole('link',{name:'TikTok'})).toHaveAttribute('href',tiktok);
  await expect(footer.getByRole('link',{name:'Facebook'})).toHaveCount(0);
  expect(await landing.evaluate(()=>performance.timeOrigin)).toBe(publicDocument);
  await landing.close();
});
