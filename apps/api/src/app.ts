import { BadRequestException, Body, CanActivate, Controller, Delete, ExecutionContext, Get, HttpCode, Injectable, Module, NotFoundException, Param, Post, Put, Query, Req, Res, UnauthorizedException, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { filtersSchema, id, productSchema, rangeSchema, settingsSchema, transactionSchema } from '@estacion/shared';
import { Shop } from './shop';

interface AdminRequest extends Request { adminToken: string }
export interface UploadedMedia { buffer: Buffer; mimetype: string; originalname: string; size: number }
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException(result.error.issues.map(issue=>issue.message).join(' '));
  return result.data;
}
function payload(value: string) {
  try { return JSON.parse(value) as unknown; }
  catch { throw new BadRequestException('Formulario inválido.'); }
}
@Injectable()
class AdminGuard implements CanActivate {
  constructor(private readonly shop: Shop) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AdminRequest>();
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException('Inicia sesión.');
    await this.shop.verify(token);
    req.adminToken = token;
    return true;
  }
}
@Controller()
class PublicController {
  constructor(private readonly shop: Shop) {}
  @Get('health') health() { return {status:'ok',demo:!!this.shop.demo}; }
  @Get('catalog') catalog() { return this.shop.catalog(); }
  @Get('media/products/:id')
  async photo(@Param('id') value:string,@Req() req:Request,@Res() res:Response) {
    const {etag,file}=await this.shop.publicPhoto(parse(id,value),req.headers['if-none-match']);
    res.set({'Cache-Control':'private, no-cache','ETag':etag});
    if(!file) {
      res.status(304).end();
      return;
    }
    res.type('image/webp').send(file);
  }
  @Post('demo/login') @HttpCode(200)
  login(@Req() req:Request) {
    if (!this.shop.demo || (req.headers.origin && req.headers.origin !== (process.env.FRONTEND_URL || 'http://localhost:3000'))) throw new NotFoundException();
    return {token:this.shop.demo.login()};
  }
}
@Controller('admin')
@UseGuards(AdminGuard)
class AdminController {
  constructor(private readonly shop: Shop) {}
  @Get('session') session() { return {admin:true}; }
  @Post('logout') @HttpCode(204)
  logout(@Req() req:AdminRequest) { this.shop.demo?.logout(req.adminToken); }
  @Get('products') products(@Req() req:AdminRequest) { return this.shop.products(req.adminToken); }
  @Put('products/order')
  sort(@Req() req:AdminRequest,@Body() value:unknown) {
    return this.shop.reorder(req.adminToken,parse(z.array(id).refine(v=>new Set(v).size===v.length),value));
  }
  @Post('products') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:10*1024*1024,fields:1,files:1}}))
  create(@Req() req:AdminRequest,@Body('data') value:string,@UploadedFile() file?:UploadedMedia) {
    return this.shop.saveProduct(req.adminToken,undefined,parse(productSchema,payload(value)),file);
  }
  @Put('products/:id') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:10*1024*1024,fields:1,files:1}}))
  update(@Req() req:AdminRequest,@Param('id') value:string,@Body('data') body:string,@UploadedFile() file?:UploadedMedia) {
    return this.shop.saveProduct(req.adminToken,parse(id,value),parse(productSchema,payload(body)),file);
  }
  @Delete('products/:id') @HttpCode(204)
  remove(@Req() req:AdminRequest,@Param('id') value:string) { return this.shop.removeProduct(req.adminToken,parse(id,value)); }
  @Get('media/products/:id')
  async photo(@Req() req:AdminRequest,@Param('id') value:string,@Res() res:Response) {
    res.setHeader('Cache-Control','no-store');
    const image = await this.shop.photo(parse(id,value),req.adminToken);
    res.type('image/webp').send(image);
  }
  @Get('settings') settings() { return this.shop.settings(); }
  @Put('settings') saveSettings(@Req() req:AdminRequest,@Body() value:unknown) { return this.shop.saveSettings(req.adminToken, parse(settingsSchema,value)); }
  @Get('options') options(@Req() req:AdminRequest) { return this.shop.options(req.adminToken); }
  @Get('dashboard')
  dashboard(@Req() req:AdminRequest,@Query() query:unknown) {
    const {from,to}=parse(rangeSchema,query);
    return this.shop.dashboard(req.adminToken,from,to);
  }
  @Get('transactions')
  transactions(@Req() req:AdminRequest,@Query() query:unknown) { return this.shop.transactions(req.adminToken,parse(filtersSchema,query)); }
  @Get('transactions/export/:format')
  async export(@Req() req:AdminRequest,@Query() query:unknown,@Param('format') format:string,@Res() res:Response) {
    const type = parse(z.enum(['xlsx','pdf']),format);
    const result = await this.shop.report(req.adminToken,parse(filtersSchema,query),type);
    res.attachment('movimientos.' + type).send(result);
  }
  @Post('transactions') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:10*1024*1024,fields:1,files:1}}))
  createTransaction(@Req() req:AdminRequest,@Body('data') value:string,@UploadedFile() file?:UploadedMedia) {
    return this.shop.saveTransaction(req.adminToken,undefined,parse(transactionSchema,payload(value)),file);
  }
  @Put('transactions/:id') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:10*1024*1024,fields:1,files:1}}))
  updateTransaction(@Req() req:AdminRequest,@Param('id') value:string,@Body('data') body:string,@UploadedFile() file?:UploadedMedia) {
    return this.shop.saveTransaction(req.adminToken,parse(id,value),parse(transactionSchema,payload(body)),file);
  }
  @Delete('transactions/:id') @HttpCode(204)
  deleteTransaction(@Req() req:AdminRequest,@Param('id') value:string) { return this.shop.removeTransaction(req.adminToken,parse(id,value)); }
  @Get('receipts/:id')
  async receipt(@Req() req:AdminRequest,@Param('id') value:string,@Res() res:Response) {
    const {mime,buffer} = await this.shop.receipt(req.adminToken,parse(id,value));
    res.setHeader('Cache-Control','no-store');
    res.type(mime).send(buffer);
  }
}
@Module({controllers:[PublicController,AdminController],providers:[Shop,AdminGuard]})
export class AppModule {}
