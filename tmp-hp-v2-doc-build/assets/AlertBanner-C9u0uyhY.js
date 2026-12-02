import{j as a}from"./react-vendor-CCvOV8qn.js";import{l as c,ap as u,aA as o,k as h}from"./index-BI9M04cd.js";import{T as p}from"./triangle-alert-9npmb5Hn.js";import{C as A}from"./circle-check-DlXgBpWQ.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const n=c("OctagonAlert",[["path",{d:"M12 16h.01",key:"1drbdi"}],["path",{d:"M12 8v4",key:"1got3b"}],["path",{d:"M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z",key:"1fd625"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=c("Wrench",[["path",{d:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",key:"cbrjhi"}]]),j={info:o,success:A,warning:p,danger:u,important:n,urgent:n,maintenance:f};function N({variant:e="info",title:t,children:r,className:d,icon:s=!0}){const i=j[e]||o,m=s===!0,l=s&&s!==!0?s:null;return a.jsxs("div",{className:h("ds-alert",`ds-alert--${e}`,d),role:"status",children:[m||l?a.jsx("span",{className:"ds-alert__icon","aria-hidden":!0,children:l||a.jsx(i,{size:18})}):null,a.jsxs("div",{className:"ds-alert__body",children:[t?a.jsx("p",{className:"ds-alert__title",children:t}):null,r?a.jsx("div",{className:"ds-alert__message",children:r}):null]})]})}export{N as A,n as O};
