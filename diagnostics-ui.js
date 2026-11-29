document.getElementById('exportDiagnostics').onclick=async()=>{try{const file=await call('diagnostics-export');if(file)toast('诊断报告已保存：'+file);}catch(error){toast(error.message);}};
