import{c as x,r as p,j as e,m as d,B as i}from"./index-DjS_hzMl.js";import{C as m}from"./card-CtMMyPhx.js";import{T as h,a as j,b as n,c as u}from"./tabs-vaMMAu-B.js";import{C as r}from"./check-CG-HRx9J.js";import"./index-D9bBbnJc.js";/**
 * @license lucide-react v0.487.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const b=[["rect",{width:"14",height:"14",x:"8",y:"8",rx:"2",ry:"2",key:"17jyea"}],["path",{d:"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",key:"zix9uf"}]],l=x("copy",b);function f(){const[t,c]=p.useState(null),a=(s,o)=>{navigator.clipboard.writeText(s),c(o),setTimeout(()=>c(null),2e3)};return e.jsx("section",{id:"installation",className:"py-24 px-4 bg-slate-900/30",children:e.jsxs("div",{className:"container mx-auto max-w-5xl",children:[e.jsxs(d.div,{className:"text-center mb-16",initial:{opacity:0,y:20},whileInView:{opacity:1,y:0},viewport:{once:!0},transition:{duration:.6},children:[e.jsx("h2",{className:"text-4xl md:text-5xl mb-4",children:"Quick Installation"}),e.jsx("p",{className:"text-xl text-slate-400 max-w-2xl mx-auto",children:"Get started in less than 5 minutes. Works with Create React App, Next.js, Vite, and more."})]}),e.jsx(d.div,{initial:{opacity:0,y:40},whileInView:{opacity:1,y:0},viewport:{once:!0},transition:{duration:.8},children:e.jsxs(h,{defaultValue:"npm",className:"w-full",children:[e.jsxs(j,{className:"grid w-full max-w-md mx-auto grid-cols-3 mb-8 bg-slate-900/50",children:[e.jsx(n,{value:"npm",className:"data-[state=inactive]:text-slate-400",children:"npm"}),e.jsx(n,{value:"yarn",className:"data-[state=inactive]:text-slate-400",children:"yarn"}),e.jsx(n,{value:"pnpm",className:"data-[state=inactive]:text-slate-400",children:"pnpm"})]}),["npm","yarn","pnpm"].map(s=>e.jsx(u,{value:s,children:e.jsx(m,{className:"bg-slate-900/50 border-slate-800 p-8",children:e.jsxs("div",{className:"space-y-6",children:[e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center justify-between mb-3",children:[e.jsx("span",{className:"text-slate-400",children:"1. Install the package"}),e.jsx(i,{size:"sm",variant:"ghost",onClick:()=>a(s==="npm"?"npm install react-render-insights":s==="yarn"?"yarn add react-render-insights":"pnpm add react-render-insights",1),children:t===1?e.jsx(r,{className:"w-4 h-4"}):e.jsx(l,{className:"w-4 h-4"})})]}),e.jsx("pre",{className:"bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto",children:e.jsxs("code",{className:"text-indigo-300",children:[s==="npm"&&"npm install react-render-insights",s==="yarn"&&"yarn add react-render-insights",s==="pnpm"&&"pnpm add react-render-insights"]})})]}),e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center justify-between mb-3",children:[e.jsx("span",{className:"text-slate-400",children:"2. Configure Babel"}),e.jsx(i,{size:"sm",variant:"ghost",onClick:()=>a(`{
  "plugins": ["react-render-insights/babel"]
}`,2),children:t===2?e.jsx(r,{className:"w-4 h-4"}):e.jsx(l,{className:"w-4 h-4"})})]}),e.jsx("pre",{className:"bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto",children:e.jsx("code",{className:"text-indigo-300",children:`{
  "plugins": ["react-render-insights/babel"]
}`})})]}),e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-center justify-between mb-3",children:[e.jsx("span",{className:"text-slate-400",children:"3. Wrap your application"}),e.jsx(i,{size:"sm",variant:"ghost",onClick:()=>a(`import { RenderInsights } from 'react-render-insights';

function App() {
  return (
    <RenderInsights>
      <YourApp />
    </RenderInsights>
  );
}`,3),children:t===3?e.jsx(r,{className:"w-4 h-4"}):e.jsx(l,{className:"w-4 h-4"})})]}),e.jsx("pre",{className:"bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto",children:e.jsx("code",{className:"text-indigo-300",children:`import { RenderInsights } from 'react-render-insights';

function App() {
  return (
    <RenderInsights>
      <YourApp />
    </RenderInsights>
  );
}`})})]}),e.jsxs("div",{className:"pt-4 border-t border-slate-800",children:[e.jsx("p",{className:"text-slate-400 mb-2",children:"4. Open the insights panel"}),e.jsxs("p",{className:"text-sm text-slate-500",children:["Press ",e.jsx("kbd",{className:"px-2 py-1 bg-slate-800 rounded border border-slate-700",children:"Ctrl+Shift+D"})," or click the floating button to toggle the insights panel"]})]})]})})},s))]})})]})})}export{f as Installation};
