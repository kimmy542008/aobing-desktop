# 乔思伯副屏适配记录

作者：Rios敖丙；微信：liao542008。

本适配针对用户现有设备：USB 33C3:F101（VMAXB16，身份回复 462×1920，串口 COM3）及 USB 345F:9132（VMAXA05，身份回复 480×480）。不承诺覆盖所有乔思伯设备。

两个屏幕于联调中均输出图片，已由用户确认。进程回报的帧计数表示传输成功，不等同于对实物图像的自动视觉检测。

串口链路独立实现：发送 F0 A5 5A 0F 查询身份，验证 VMAX 型号及尺寸后传输匹配原生尺寸的独立 JPEG 帧。没有采用另一种社区资料所述的 60 字节帧头，因为对应固件族的直接 JPEG 流在当前实机上得到验证。

USB 方形屏通过用户已经安装的 MSDISPLAYSDKWRRAPER.dll 调用 C ABI。设备结构、函数签名和 BGRA 数据布局来自当前安装包的静态元数据和本机 SDK 的 REA 分析。480×480 使用 OEM VIC 143 的应用侧模式目录；LCD 的实际时序由设备固件决定。适配程序不提供刷写固件、Flash/EEPROM 写入、风扇或水泵控制入口。

本应用没有复制、打包乔思伯应用、原厂 DLL 或驱动；仅使用用户现有安装目录下的显示 SDK。C# 桥接程序与串口发送实现由本项目编写。

协议事实交叉参考：

- https://github.com/emaspa/infopanel-1/tree/all-changes/InfoPanel/JonsboPanel （GPL-3.0 项目；参考设备与协议事实，本项目未复制其驱动实现源码）
- https://github.com/mike-novotny/sensor-panel （不同帧头协议的对照资料，未采用其代码）

原厂 EXE 版本 1.0.2.10，SHA-256 fa92c079e6648a908d643867d2526b49e5891b512d7adcce2768090155b01b6d；本机 SDK SHA-256 63e55470ea068faadffb70bda4f5afdadad36cdd521e803aeaef6b7f6b2c6a04。这些是分析时的版本记录，不是对任意后续 SDK 版本的兼容性保证。
