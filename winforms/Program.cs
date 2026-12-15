using System.Diagnostics;
using System.Text;
using System.Runtime.InteropServices;
internal static class Program {
    [DllImport("elina", CallingConvention=CallingConvention.Cdecl)]
    static extern uint elina_abi_version();
    [STAThread] static void Main() {
        ApplicationConfiguration.Initialize();
        var form=new Form{Text="ELINA Trit ASR",Width=850,Height=640};
        var layout=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,AutoScroll=true};
        var inputs=new List<TextBox>();
        foreach(var label in new[]{"asr_infer.exe","VAE I8_S GGUF","LM I2_S GGUF","Audio WAV"}){
            layout.Controls.Add(new Label{Text=label,AutoSize=true});
            var row=new FlowLayoutPanel{AutoSize=true,Dock=DockStyle.Top};
            var box=new TextBox{Width=620}; inputs.Add(box);row.Controls.Add(box);
            var browse=new Button{Text="Chọn..."};
            browse.Click+=(_,_)=>{using var d=new OpenFileDialog();if(d.ShowDialog()==DialogResult.OK)box.Text=d.FileName;};
            row.Controls.Add(browse);layout.Controls.Add(row);
        }
        var abi=new Label{AutoSize=true};
        try{abi.Text=$"Trit ABI: {elina_abi_version():X8}";}catch(Exception){abi.Text="Trit DLL chưa có / sai kiến trúc";}
        layout.Controls.Add(abi);
        var go=new Button{Text="Nhận dạng",AutoSize=true};
        var output=new TextBox{Multiline=true,ScrollBars=ScrollBars.Vertical,Width=760,Height=270,ReadOnly=true};
        layout.Controls.Add(go);layout.Controls.Add(output);form.Controls.Add(layout);
        go.Click+=async (_,_)=>{
            go.Enabled=false;output.Clear();
            try {
                if(inputs.Any(t=>!File.Exists(t.Text)))throw new IOException("Thiếu file.");
                var psi=new ProcessStartInfo(inputs[0].Text){UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true,CreateNoWindow=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
                foreach(var arg in new[]{"--vae-model",inputs[1].Text,"--lm-model",inputs[2].Text,"--audio",inputs[3].Text,"-t","4","--prompt-format","text","--greedy"})psi.ArgumentList.Add(arg);
                using var proc=Process.Start(psi)??throw new IOException("Không khởi động được.");
                var stdout=proc.StandardOutput.ReadToEndAsync();var stderr=proc.StandardError.ReadToEndAsync();
                using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(30));
                try{await proc.WaitForExitAsync(timeout.Token);}catch(OperationCanceledException){proc.Kill(true);throw;}
                var err=await stderr;
                if(proc.ExitCode!=0||err.Contains("Error:")||!err.Contains("Timing Summary"))throw new IOException(err);
                output.Text=await stdout;
            }catch(Exception ex){output.Text=ex.Message;}finally{go.Enabled=true;}
        };
        Application.Run(form);
    }
}
