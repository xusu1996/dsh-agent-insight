// Collect only executable identities and aggregate counters for Harness processes.
// The "icons" invocation receives only paths from the expanded directory, never file contents.
#import <AppKit/AppKit.h>
#import <libproc.h>
#import <mach/mach_time.h>
#import <sys/resource.h>

static NSArray *sample(void) {
  int n = proc_listpids(PROC_ALL_PIDS,0,NULL,0) / sizeof(pid_t) + 128;
  pid_t *pids = calloc(n,sizeof(pid_t));
  n = proc_listpids(PROC_ALL_PIDS,0,pids,n*sizeof(pid_t)) / sizeof(pid_t);
  mach_timebase_info_data_t t;
  mach_timebase_info(&t);
  NSMutableArray *rows = [NSMutableArray array];
  for(int i=0; i<n; i++){
    char buf[PROC_PIDPATHINFO_MAXSIZE] = {0};
    int pid=pids[i];
    if(pid<=0 || proc_pidpath(pid,buf,sizeof(buf))<=0)continue;
    NSString *path = [NSString stringWithUTF8String:buf];
    if(!path || [path rangeOfString:@"/DeepSeek Harness.app/Contents/"].location == NSNotFound)continue;
    struct proc_bsdinfo b={0};
    if(proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, &b,sizeof(b))<=0 || b.pbi_uid!=getuid())continue;
    struct rusage_info_v2 ru={0};
    if(proc_pid_rusage(pid,RUSAGE_INFO_V2,(rusage_info_t *)&ru)!=0)continue;
    [rows addObject:@{@"pid":@(pid),@"parent":@(b.pbi_ppid),@"name":path.lastPathComponent,
      @"start":@(ru.ri_proc_start_abstime),@"memory":@(ru.ri_resident_size),
      @"read":@(ru.ri_diskio_bytesread),@"write":@(ru.ri_diskio_byteswritten),
      @"cpuTime":@((ru.ri_user_time+ru.ri_system_time)*(double)t.numer/t.denom/1000000.)}];
  }
  free(pids);
  return rows;
}
static NSArray *icons(void){
  NSArray *names=[NSJSONSerialization JSONObjectWithData:[[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile] options:0 error:nil];
  NSMutableArray *results=[NSMutableArray array];
  for(NSString *name in names) @autoreleasepool {
    NSImage *image=[NSWorkspace.sharedWorkspace iconForFile:name];
    NSBitmapImageRep *b=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:48 pixelsHigh:48 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
    [NSGraphicsContext saveGraphicsState];
    [NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithBitmapImageRep:b]];
    [image drawInRect:NSMakeRect(0,0,48,48)];
    [NSGraphicsContext restoreGraphicsState];
    NSData *png=[b representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    [results addObject:[png base64EncodedStringWithOptions:0] ?: @""];
  }
  return results;
}
int main(int argc,char **argv) {
  @autoreleasepool {
    NSArray *result=argc==2 && !strcmp(argv[1],"icons")? icons():sample();
    NSData *d=[NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    fwrite(d.bytes,1,d.length,stdout);
  }
}
