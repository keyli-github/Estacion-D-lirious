'use client';
import { useState } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, CircleDollarSign, ReceiptText, TrendingUp, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard, Distribution, Transaction } from '@estacion/types';
import { daysBetween, localDate, money, offsetDate } from '@estacion/shared';
import { Empty, Failure, Loading, PageHeading, useQuery } from './ui';

type Period='today'|'yesterday'|'week'|'month'|'year'|'custom';
type Range={from:string;to:string};
const labels:Record<Period,string>={today:'Hoy',yesterday:'Ayer',week:'Semana',month:'Mes',year:'Año',custom:'Rango personalizado'};
const colors=['#62683b','#700d25','#c49a62','#a8aa7e','#9d5161','#d9afa2','#443e36','#887954'];
const dateLabel=(day:string)=>new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00Z'));
function calendar(period:Exclude<Period,'custom'>,shift:number):Range {
  const today=localDate();
  const date=new Date(today+'T12:00Z');
  if(period==='today'||period==='yesterday') {
    const day=offsetDate(today,shift+(period==='yesterday'?-1:0)); return {from:day,to:day};
  }
  if(period==='week') {
    const monday=offsetDate(today,-((date.getUTCDay()+6)%7)+shift*7); return {from:monday,to:offsetDate(monday,6)};
  }
  const [year,month]=today.split('-').map(Number);
  if(period==='year')return {from:(year+shift)+'-01-01',to:(year+shift)+'-12-31'};
  const first=new Date(Date.UTC(year,month-1+shift,1,12)).toISOString().slice(0,10);
  const last=new Date(Date.UTC(year,month+shift,0,12)).toISOString().slice(0,10);
  return {from:first,to:last};
}
function Donut({title,items}:{title:string;items:Distribution[]}) {
  return <section className="panel chart-panel"><h2>{title}</h2>{items.length?<div className="donut-content">
    <div className="donut-chart"><ResponsiveContainer width="100%" height="100%" minWidth={0}><PieChart><Pie data={items} dataKey="value" nameKey="name" innerRadius="54%" outerRadius="84%" paddingAngle={2} isAnimationActive={false}>
      {items.map((item,index)=><Cell key={item.name} fill={colors[index%colors.length]}/>)}
    </Pie><Tooltip formatter={(value:unknown)=>money(Number(value))}/></PieChart></ResponsiveContainer></div>
    <ul className="donut-legend">{items.map((item,index)=><li key={item.name}><i style={{background:colors[index%colors.length]}}/><span>{item.name}</span><strong>{money(item.value)}</strong></li>)}</ul>
  </div>:<Empty>Sin datos para este periodo.</Empty>}</section>;
}
function MovementPreview({items}:{items:Transaction[]}) {
  return <section className="panel recent-panel"><h2>Últimos movimientos</h2>
    {items.length?<div className="table-scroll"><table><thead><tr><th>Descripción</th><th>Fecha</th><th>Tipo</th><th className="right">Importe</th></tr></thead><tbody>
      {items.map(item=><tr key={item.id}><td className="strong">{item.description}</td><td>{dateLabel(item.date)}</td><td><span className={'pill '+item.type}>{item.type==='income'?'Ingreso':'Gasto'}</span></td><td className={'right strong '+(item.type==='income'?'positive':'negative')}>{item.type==='income'?'+':'−'}{money(item.amount)}</td></tr>)}
    </tbody></table></div>:<Empty>No hay movimientos en el periodo seleccionado.</Empty>}
  </section>;
}
function DashboardBody({data}:{data:Dashboard}) {
  const kpis=[
    {label:'Total de ingresos',value:money(data.income),icon:ArrowDownLeft,tone:'olive'},
    {label:'Total de gastos',value:money(data.expense),icon:ArrowUpRight,tone:'rose'},
    {label:'Saldo neto',value:money(data.net),icon:Wallet,tone:'gold'},
    {label:'Movimientos',value:new Intl.NumberFormat('es-PE').format(data.count),icon:ReceiptText,tone:'olive'},
    {label:'Promedio diario de ingresos',value:money(data.average),icon:CircleDollarSign,tone:'gold'},
    {label:'Variación de ingresos',value:data.change===null?'—':new Intl.NumberFormat('es-PE',{signDisplay:'exceptZero',maximumFractionDigits:1}).format(data.change)+' %',icon:TrendingUp,tone:'olive',note:data.change===null?'Periodo anterior sin ingresos':'Respecto al periodo anterior'},
  ];
  return <>
    <div className="kpi-grid">{kpis.map(({label,value,icon:Icon,tone,note})=><section key={label} className="panel kpi"><span className={'kpi-icon '+tone}><Icon size={19}/></span><div><h2>{label}</h2><strong>{value}</strong>{note&&<small>{note}</small>}</div></section>)}</div>
    <div className="charts-grid">
      <section className="panel chart-panel"><div className="chart-heading"><h2>Ingresos y gastos</h2><div className="chart-key"><span><i style={{background:colors[0]}}/>Ingresos</span><span><i style={{background:colors[1]}}/>Gastos</span></div></div>
        {data.count?<div className="chart-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={data.days} margin={{top:12,right:10,left:0,bottom:0}}>
          <CartesianGrid stroke="#ecece5" vertical={false}/><XAxis dataKey="date" tickFormatter={dateLabel} tickLine={false} axisLine={false} minTickGap={17} tick={{fontSize:11}}/><YAxis tickLine={false} axisLine={false} tick={{fontSize:11}} width={45}/>
          <Tooltip labelFormatter={(value:unknown)=>dateLabel(String(value))} formatter={(value:unknown)=>money(Number(value))}/><Bar name="Ingresos" dataKey="income" fill={colors[0]} radius={[4,4,0,0]} maxBarSize={23} isAnimationActive={false}/><Bar name="Gastos" dataKey="expense" fill={colors[1]} radius={[4,4,0,0]} maxBarSize={23} isAnimationActive={false}/>
        </BarChart></ResponsiveContainer></div>:<Empty>Sin ingresos ni gastos en este periodo.</Empty>}
      </section>
      <section className="panel chart-panel"><div className="chart-heading"><h2>Evolución del saldo</h2><Activity size={19}/></div>
        {data.count?<div className="chart-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}><LineChart data={data.days} margin={{top:12,right:12,left:0,bottom:0}}><CartesianGrid stroke="#ecece5" vertical={false}/>
          <XAxis dataKey="date" tickFormatter={dateLabel} tickLine={false} axisLine={false} minTickGap={17} tick={{fontSize:11}}/><YAxis tickLine={false} axisLine={false} tick={{fontSize:11}} width={45}/>
          <Tooltip labelFormatter={(value:unknown)=>dateLabel(String(value))} formatter={(value:unknown)=>money(Number(value))}/><Line name="Saldo" type="monotone" dataKey="balance" stroke="#62683b" strokeWidth={2.3} dot={data.days.length===1} isAnimationActive={false}/>
        </LineChart></ResponsiveContainer></div>:<Empty>Sin saldo registrado en este periodo.</Empty>}
      </section>
      <Donut title="Gastos por categoría" items={data.categories}/><Donut title="Ingresos por método de pago" items={data.methods}/>
    </div>
    <MovementPreview items={data.recent}/>
  </>;
}
export function DashboardPage() {
  const [period,setPeriod]=useState<Period>('month');
  const [shift,setShift]=useState(0);
  const [custom,setCustom]=useState<Range>(()=>calendar('month',0));
  const range=period==='custom'?custom:calendar(period,shift);
  const valid=!!range.from&&!!range.to&&daysBetween(range.from,range.to)>=0&&daysBetween(range.from,range.to)<=1095;
  function move(step:number) {
    if(period!=='custom'){setShift(s=>s+step);return;}
    if(!valid)return;
    const days=daysBetween(range.from,range.to)+1;
    setCustom({from:offsetDate(range.from,step*days),to:offsetDate(range.to,step*days)});
  }
  return <>
    <PageHeading title="Dashboard" subtitle="Consulta la actividad financiera de tu estación.">
      <span className="timezone"><CalendarDays size={16}/>Hora de Lima · PEN</span>
    </PageHeading>
    <div className="panel dashboard-filters">
      <div className="period-tabs" aria-label="Periodo">{Object.entries(labels).map(([key,label])=><button type="button" key={key} aria-pressed={key===period} onClick={()=>{setPeriod(key as Period);setShift(0);}}>{label}</button>)}</div>
      <div className="period-range">
        {period==='custom'?<div className="inline-dates"><label><span className="sr-only">Fecha inicial</span><input type="date" value={custom.from} onChange={event=>setCustom({...custom,from:event.target.value})}/></label><label><span className="sr-only">Fecha final</span><input type="date" value={custom.to} onChange={event=>setCustom({...custom,to:event.target.value})}/></label></div>:<span>{dateLabel(range.from)}{range.from!==range.to?' – '+dateLabel(range.to):''} · {range.to.slice(0,4)}</span>}
        <button type="button" className="icon-button" aria-label="Periodo anterior" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
        <button type="button" className="icon-button" aria-label="Periodo siguiente" onClick={()=>move(1)}><ChevronRight size={18}/></button>
      </div>
    </div>
    {valid?<DashboardResults range={range}/>:<Failure message="Selecciona un rango válido de hasta tres años."/>}
  </>;
}
function DashboardResults({range}:{range:Range}) {
  const {data,loading,refreshing,error,refresh}=useQuery<Dashboard>('dashboard?'+new URLSearchParams(range));
  if(loading)return <Loading/>;
  if(error)return <Failure message={error} retry={refresh}/>;
  return data?<div aria-busy={refreshing}><DashboardBody data={data}/></div>:null;
}
