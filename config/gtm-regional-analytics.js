const setDefaultConsentState = require('setDefaultConsentState');
setDefaultConsentState({"analytics_storage":"denied","ad_storage":"denied","ad_user_data":"denied","ad_personalization":"denied"});
const getTimestampMillis = require('getTimestampMillis');
setDefaultConsentState({"analytics_storage":"granted","region":["AF","AI","AS","AU","AW","BZ","CK","ER","FJ","FM","GD","GU","GW","GY","HN","IQ","KH","KN","KW","MH","MP","MV","NA","NR","NU","NZ","PG","PK","PW","SB","SD","SL","SR","SS","TC","TL","TV","US","VA","VC","VI","WS","YE"]});
if (getTimestampMillis() < 1810080000000) {
  setDefaultConsentState({"analytics_storage":"granted","region":["IN"]});
}
if (getTimestampMillis() < 1798675200000) {
  setDefaultConsentState({"analytics_storage":"granted","region":["LK"]});
}
data.gtmOnSuccess();
