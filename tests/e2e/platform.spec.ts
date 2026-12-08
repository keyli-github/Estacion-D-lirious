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
  await expect(page.getByRole('heading',{name:'Elige tu destino'})).toBeAttached();
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('img').evaluateAll(async images=>{
    for(const image of images) (image as HTMLImageElement).loading='eager';
    await Promise.all(images.map(image=>(image as HTMLImageElement).decode()));
  });
  await page.screenshot({path:screenshots+'/landing-'+(isMobile?'movil':'escritorio')+'.png',fullPage:true,animations:'disabled'});
  await fits(page);
  const first=page.getByRole('link',{name:'Consultar por Kioto en flor'});
  const href=await first.getAttribute('href');
  expect(href).toContain('https://wa.me/');
  expect(new URL(href!).searchParams.get('text')).toMatch(/Kioto en flor/);
  await page.getByRole('link',{name:'Elegir mi ramo'}).click();
  await expect(page).toHaveURL(/#ramos$/);
  await page.getByRole('button',{name:'Siguientes ramos'}).click();
  await expect(page.locator('.carousel-dots button[aria-current]')).toHaveAttribute('aria-label','Ir a la posición 2');
  await page.locator('.product-track').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.carousel-dots button[aria-current]')).toHaveAttribute('aria-label','Ir a la posición 1');
  if(isMobile) {
    await page.getByRole('button',{name:'Abrir menú'}).click();
    await expect(page.getByRole('navigation',{name:'Navegación principal'})).toBeVisible();
  }
  await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Envíos'}).click();
  await expect(page).toHaveURL(/#envios$/);
});
test('protección y dashboard, filtros, periodo vacío y capturas',async({page,request,isMobile})=>{
  await page.goto('/admin/movimientos');
  await expect(page).toHaveURL(/\/admin$/);
  expect((await request.get('http://localhost:4000/admin/transactions')).status()).toBe(401);
  await openAdmin(page);
  await expect(page.getByRole('heading',{name:'Últimos movimientos'})).toBeVisible();
  await fits(page);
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
  await page.getByRole('button',{name:'Nuevo movimiento'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Monto (S/)').fill('50.25');
  await dialog.getByLabel('Categoría').selectOption({label:'Adelantos'});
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
  await dialog.getByLabel('Monto (S/)').fill('51');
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
test('catálogo, orden, publicación y datos de contacto',async({page,isMobile})=>{
  await openAdmin(page);
  await navigate(page,'Ramos del carrusel');
  await expect(page.getByText('Kioto en flor',{exact:true})).toBeVisible();
  await page.screenshot({path:screenshots+'/ramos-'+(isMobile?'movil':'escritorio')+'.png',fullPage:true,animations:'disabled'});
  const name='Ramo de prueba '+(isMobile?'móvil':'escritorio');
  await page.getByRole('button',{name:'Nuevo ramo'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Nombre del ramo').fill(name);
  await dialog.getByLabel('Precio (S/)').fill('70');
  await dialog.locator('input[type=file]').setInputFiles('supabase/seed-assets/kioto.webp');
  await expect(dialog.getByAltText('Vista previa del ramo')).toBeVisible();
  await dialog.getByRole('button',{name:'Guardar ramo'}).click();
  await expect(page.getByText('Ramo creado.')).toBeVisible();
  await page.getByRole('button',{name:'Subir '+name}).click();
  await expect(page.getByText('Orden del carrusel actualizado.')).toBeVisible();
  await page.getByRole('button',{name:'Ocultar '+name}).click();
  await expect(page.getByText('Ramo retirado de la landing.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link',{name:'Consultar por '+name})).toHaveCount(0);
  await page.goto('/admin/ramos');
  await page.getByRole('button',{name:'Eliminar '+name}).click();
  await dialog.getByRole('button',{name:'Eliminar',exact:true}).click();
  await expect(page.getByText('Ramo eliminado.')).toBeVisible();
  await navigate(page,'Contacto y redes');
  await expect(page.getByRole('heading',{name:'Contacto y redes'})).toBeVisible();
  const message='Hola, quiero consultar por el próximo destino desde '+(isMobile?'mi móvil':'mi computadora')+'.';
  await page.getByLabel('Mensaje predeterminado de WhatsApp').fill(message);
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByText('Información comercial actualizada.')).toBeVisible();
  await page.goto('/');
  const href=await page.getByRole('link',{name:'Consultar por WhatsApp',exact:true}).getAttribute('href');
  expect(new URL(href!).searchParams.get('text')).toBe(message);
});
