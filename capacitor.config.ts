import type {CapacitorConfig} from '@capacitor/cli'
const config:CapacitorConfig={
 appId:'com.spendwise.app',appName:'SpendWise', webDir:'dist',
 backgroundColor:'#121214',loggingBehavior:'none',
 android:{allowMixedContent:false,webContentsDebuggingEnabled:false,backgroundColor:'#121214'},
 plugins:{SplashScreen:{launchAutoHide:true,launchShowDuration:350,backgroundColor:'#121214',showSpinner:false},LocalNotifications:{smallIcon:'ic_notification',iconColor:'#c9f79b'}}
}
export default config
