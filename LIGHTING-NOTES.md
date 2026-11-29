# 灯光接入调查

最终采用 Windows LampArray COM 接口，在 Electron 主进程调用，未采用下述失败的底层 HID 或 GCC 私有 API。当前安装包不分发这些底层测试程序。

验证：用户开启了 Windows 动态光效的“兼容的前台应用始终控制灯光”；前台应用主动设置 LampArray.IsEnabled 并调用 SetColor 后，用户确认机箱产生冰蓝呼吸。只读 IsAvailable 仍为 false，不能仅凭这一值阻止首次设置或判定实物没有响应，实际设置由 Windows API 权限检查；不绕过系统检查。新管理器的极光渐变、停止与释放接口也通过运行测试。当前为前台通道，尚未配置 MSIX 后台灯控身份，不能保证最小化或后台时持续占有控制权。

灯具接口当前仅报告 1 个区域，因此提供整体颜色、渐变、呼吸与亮度速度控制，不宣称逐颗灯珠寻址。使用 Koffi MIT 许可的 N-API 互操作，保留其原始许可证与作者信息。Windows COM ABI 签名参考 Microsoft windows-rs 的 Windows.Devices.Lights 定义（MIT/Apache-2.0）。

作者：Rios敖丙。主板实测识别为 GIGABYTE Z890M AORUS ELITE WIFI7 ICE。

Windows LampArray 枚举到 ITE 5711 的 MI_00 接口，名称 NIKKOLEO，报告 1 个区域。外部 PowerShell 探测进程 IsAvailable=false；这不证明前台应用或厂商驱动不可用，用户确认 Windows 自带灯效可以控制实物。

独立 HID 只查询和发送运行时颜色，目标固定 VID 048D / PID 5711、MI_01、UsagePage FF89 / Usage CC。识别 IT5711-GIGABYTE V0.0.32.3。尝试单个和逐区域静态颜色、运行时 LampArray 切换、灯效使能后，Windows API 传输返回成功，但用户连续三次确认机箱无可见变化。传输成功不等于实物受控，测试已停止；未执行闪存、校准、SMBus、BIOS、风扇和水泵写入。

厂商 RgbMotherboard.dll 的公开托管接口可识别主板名，但 SMBCtrl 初始化返回 4317，DevId=0、RGBs=null，未发送厂商颜色命令。原因未确诊，不能归因为权限或缺驱动。失败探测保存在 research-vendor-lighting/，不随安装包分发。

协议事实参考 OpenRGB 维护者代码（仅用于研究；独立实现互操作与颜色算法，未复制其控制器实现）：
- https://github.com/CalcProgrammer1/OpenRGB/tree/master/Controllers/GigabyteRGBFusion2USBController
- Microsoft LampArray API：https://learn.microsoft.com/uwp/api/windows.devices.lights.lamparray

原厂程序与 DLL 保留各自版权。静态证据 gcc-evidence.json 仅留研究目录，不分发。
