package app.sixmile;

import android.service.notification.NotificationListenerService;

/**
 * Does nothing on its own. Its only job is to exist, so the user can give 6 Mile Notification access,
 * which Android requires before an app may read what music is playing.
 */
public class MediaListener extends NotificationListenerService {
}
